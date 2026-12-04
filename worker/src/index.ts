import { Hono } from "hono";
import { cors } from "hono/cors";
import { streamSSE } from "hono/streaming";
import {
  AGENT_LIMITS,
  type AgentSseEvent,
} from "../../shared/agent-contract.ts";
import {
  createInitialState,
  signStateToken,
  verifyStateToken,
} from "./agent/state.ts";
import { getClientIp, SlidingWindowRateLimiter } from "./lib/rate-limit.ts";
import {
  chatRequestSchema,
  detectAbusiveInput,
  isValidTimeZone,
  slotsQuerySchema,
} from "./schemas/chat.ts";
import { fetchAvailableSlots, normalizeCalTimeZone } from "./services/calcom.ts";
import { runAgentConversationTurn } from "./services/groq.ts";
import type { ServiceDependencies, WorkerBindings } from "./types/env.ts";

export function createApp(deps: ServiceDependencies = {}) {
  const app = new Hono<{ Bindings: WorkerBindings }>();

  const ipLimiter = new SlidingWindowRateLimiter({
    windowMs: 60_000,
    maxRequests: 25,
    burstWindowMs: 10_000,
    maxBurstRequests: 6,
  });

  const sessionLimiter = new SlidingWindowRateLimiter({
    windowMs: 60_000,
    maxRequests: 15,
    burstWindowMs: 10_000,
    maxBurstRequests: 4,
  });

  // Security headers & CORS
  app.use("/api/*", async (c, next) => {
    const rawOrigins =
      c.env.ALLOWED_ORIGINS ||
      "https://www.achaialabs.tech,https://achaialabs.tech,http://localhost:5173,http://127.0.0.1:5173";
    const allowlist = rawOrigins
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const corsMiddleware = cors({
      origin: (origin) => {
        if (!origin) return allowlist[0] || "*";
        return allowlist.includes(origin) ? origin : "";
      },
      allowMethods: ["GET", "POST", "OPTIONS"],
      allowHeaders: ["Content-Type", "Accept"],
      maxAge: 86400,
    });

    return corsMiddleware(c, next);
  });

  app.get("/health", (c) => {
    return c.json({
      ok: true,
      service: "achaia-agent-worker",
      configured: {
        groq: Boolean(c.env.GROQ_API_KEY),
        calcom: Boolean(c.env.CALCOM_API_KEY && c.env.CALCOM_EVENT_TYPE_ID),
        googleSheets: Boolean(
          c.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
            c.env.GOOGLE_PRIVATE_KEY &&
            c.env.GOOGLE_SHEET_ID
        ),
      },
    });
  });

  app.post("/api/slots", async (c) => {
    const ip = getClientIp(c.req.raw.headers);
    const ipCheck = ipLimiter.check(`slots:${ip}`);
    if (!ipCheck.allowed) {
      c.header("Retry-After", String(ipCheck.retryAfterSeconds));
      return c.json(
        { error: "RATE_LIMITED", message: "Too many availability requests. Please slow down." },
        429
      );
    }

    const body = await c.req.json().catch(() => null);
    const parsed = slotsQuerySchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          error: "INVALID_REQUEST",
          message: "Invalid date or timezone parameters.",
          details: parsed.error.issues,
        },
        400
      );
    }

    const timeZone = isValidTimeZone(parsed.data.timeZone)
      ? parsed.data.timeZone
      : "Asia/Kolkata";

    try {
      const result = await fetchAvailableSlots(
        c.env,
        { ...parsed.data, timeZone },
        deps
      );
      return c.json(result);
    } catch (err) {
      return c.json(
        {
          error: "CALCOM_UNAVAILABLE",
          message: err instanceof Error ? err.message : "Failed to fetch slots.",
        },
        502
      );
    }
  });

  app.post("/api/chat", async (c) => {
    c.header("Cache-Control", "no-store");

    // 1. Payload size guard
    const contentLengthHeader = c.req.header("content-length");
    if (contentLengthHeader && Number(contentLengthHeader) > AGENT_LIMITS.MAX_PAYLOAD_BYTES) {
      return c.json(
        { error: "PAYLOAD_TOO_LARGE", message: "Request payload exceeds 32KB limit." },
        413
      );
    }

    let rawBody = "";
    try {
      rawBody = await c.req.text();
    } catch {
      return c.json({ error: "INVALID_BODY", message: "Unable to read request body." }, 400);
    }

    if (new TextEncoder().encode(rawBody).length > AGENT_LIMITS.MAX_PAYLOAD_BYTES) {
      return c.json(
        { error: "PAYLOAD_TOO_LARGE", message: "Request payload exceeds 32KB limit." },
        413
      );
    }

    let jsonBody: unknown;
    try {
      jsonBody = JSON.parse(rawBody);
    } catch {
      return c.json({ error: "INVALID_JSON", message: "Malformed JSON request body." }, 400);
    }

    // 2. Request schema validation
    const parsed = chatRequestSchema.safeParse(jsonBody);
    if (!parsed.success) {
      return c.json(
        {
          error: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Invalid chat request.",
          details: parsed.error.issues,
        },
        400
      );
    }

    const payload = parsed.data;

    // 3. Rate limiting (IP + session)
    const ip = getClientIp(c.req.raw.headers);
    const ipDecision = ipLimiter.check(`ip:${ip}`);
    if (!ipDecision.allowed) {
      c.header("Retry-After", String(ipDecision.retryAfterSeconds));
      return c.json(
        {
          error: "RATE_LIMITED",
          message: "You are sending messages too quickly. Please wait a few seconds.",
        },
        429
      );
    }

    const sessionDecision = sessionLimiter.check(`sess:${payload.sessionId}`);
    if (!sessionDecision.allowed) {
      c.header("Retry-After", String(sessionDecision.retryAfterSeconds));
      return c.json(
        {
          error: "SESSION_RATE_LIMITED",
          message: "Session message rate limit reached. Please pause briefly.",
        },
        429
      );
    }

    // 4. Abuse / prompt-injection filter on latest user message
    const lastMessage = payload.messages[payload.messages.length - 1];
    if (!lastMessage || lastMessage.role !== "user") {
      return c.json(
        { error: "INVALID_TURN", message: "Latest message must come from the user." },
        400
      );
    }

    const abuseCheck = detectAbusiveInput(lastMessage.content);
    if (abuseCheck.blocked) {
      return c.json(
        {
          error: "POLICY_BLOCKED",
          message:
            "I can only help with Achaia Labs services, project scoping, proposals, and scheduling discovery calls.",
        },
        400
      );
    }

    // 5. Verify signed conversational state
    const signingSecret =
      c.env.SESSION_SIGNING_SECRET || c.env.GROQ_API_KEY || "dev-fallback-secret";
    const userTimeZone =
      payload.timeZone && isValidTimeZone(payload.timeZone)
        ? normalizeCalTimeZone(payload.timeZone)
        : "Asia/Kolkata";

    const verifiedState = await verifyStateToken(
      payload.stateToken,
      payload.sessionId,
      signingSecret
    );
    const initialState =
      verifiedState ?? createInitialState(payload.sessionId, userTimeZone);

    // 6. Stream conversational response + live tool execution via SSE
    return streamSSE(c, async (stream) => {
      const emit = async (event: AgentSseEvent) => {
        await stream.writeSSE({
          data: JSON.stringify(event),
        });
      };

      try {
        await emit({
          type: "meta",
          sessionId: initialState.sessionId,
          phase: initialState.phase,
        });

        const nextState = await runAgentConversationTurn({
          env: c.env,
          messages: payload.messages,
          initialState,
          userTimeZone,
          confirmBookingSlot: payload.confirmBookingSlot,
          emit,
          deps,
        });

        const nextToken = await signStateToken(nextState, signingSecret);

        await emit({
          type: "state",
          state: nextState,
          stateToken: nextToken,
        });
        await emit({ type: "done" });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Something went wrong while processing your request.";
        await emit({
          type: "error",
          code: "AGENT_RUNTIME_ERROR",
          message: message.includes("GROQ_API_KEY")
            ? "Assistant service is not configured yet. Please use /contact or email contact@achaialabs.tech."
            : "Sorry, I hit a temporary issue reaching our engineering assistant. Please try again or reach us at contact@achaialabs.tech.",
        });
        await emit({ type: "done" });
      }
    });
  });

  return app;
}

const app = createApp();

export default app;

