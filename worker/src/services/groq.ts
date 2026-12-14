import type {
  AgentSseEvent,
  ChatMessageInput,
  ConversationState,
} from "../../../shared/agent-contract.ts";
import {
  applyBookingToState,
  evaluateBookingPermission,
  mergeLeadDetails,
} from "../agent/state.ts";
import { buildSystemPrompt } from "../lib/system-prompt.ts";
import {
  createBookingToolSchema,
  getAvailableSlotsToolSchema,
  saveLeadProposalToolSchema,
} from "../schemas/chat.ts";
import type { ServiceDependencies, WorkerBindings } from "../types/env.ts";
import { createCalcomBooking, fetchAvailableSlots } from "./calcom.ts";
import { appendLeadRecordToSheet } from "./google-sheets.ts";

const GROQ_CHAT_COMPLETIONS_URL =
  "https://api.groq.com/openai/v1/chat/completions";
const GROQ_TIMEOUT_MS = 35_000;
const MAX_TOOL_ROUNDS = 4;
const MAX_CONTEXT_MESSAGES = 12;
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";

class GroqApiError extends Error {
  code?: string;
  status?: number;

  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = "GroqApiError";
    this.code = code;
    this.status = status;
  }
}

const AGENT_TOOLS = [
  {
    type: "function",
    function: {
      name: "get_available_slots",
      description: "Fetch live Cal.com discovery call slots for a YYYY-MM-DD range.",
      parameters: {
        type: "object",
        properties: {
          startDate: { type: "string", description: "YYYY-MM-DD" },
          endDate: { type: "string", description: "YYYY-MM-DD (<=7 days)" },
          timeZone: { type: "string", description: "IANA timezone" },
        },
        required: ["startDate", "endDate", "timeZone"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "save_lead_proposal",
      description: "Save visitor project proposal and contact info to CRM sheet.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          email: { type: "string" },
          company: { type: "string" },
          phone: { type: "string" },
          serviceVertical: { type: "string" },
          proposalSummary: { type: "string", description: "Project scope/goals summary" },
          budgetRange: { type: "string" },
          timeline: { type: "string" },
        },
        required: ["proposalSummary"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_booking",
      description:
        "Book a confirmed Cal.com slot after get_available_slots, with name, email, phone number, and explicit user confirmation.",
      parameters: {
        type: "object",
        properties: {
          start: { type: "string", description: "Exact ISO start from get_available_slots" },
          name: { type: "string" },
          email: { type: "string" },
          phone: {
            type: "string",
            description: "Attendee phone number (with country code if available, e.g. +91 9876543210)",
          },
          timeZone: { type: "string" },
          company: { type: "string" },
          serviceVertical: { type: "string" },
          proposalSummary: { type: "string" },
        },
        required: ["start", "name", "email", "phone", "timeZone"],
      },
    },
  },
];

interface ParsedToolCall {
  callId: string;
  name: string;
  rawArgs: string;
}

interface StreamTurnResult {
  content: string;
  toolCalls: ParsedToolCall[];
}

function applyReasoningConfig(
  payload: Record<string, unknown>,
  model: string,
  configuredEffort?: string
): void {
  const lower = model.toLowerCase();
  const effort = (configuredEffort || "low").trim().toLowerCase();

  if (lower.includes("qwen")) {
    payload.reasoning_format = "hidden";
    payload.reasoning_effort = ["none", "low", "medium", "high"].includes(effort)
      ? effort
      : "none";
  } else if (lower.includes("gpt-oss")) {
    // gpt-oss models only support low | medium | high (rejects "none")
    payload.reasoning_effort = ["low", "medium", "high"].includes(effort)
      ? effort
      : "low";
  }
}

async function consumeGroqSseStream(
  response: Response,
  emit: (event: AgentSseEvent) => Promise<void>
): Promise<StreamTurnResult> {
  if (!response.body) {
    throw new Error("Groq returned an empty stream body.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  let inThinkBlock = false;
  let pendingTagBuffer = "";

  const toolCallsByIndex = new Map<number, ParsedToolCall>();

  // Strips any stray <think>...</think> blocks if a model ignores reasoning_format=hidden
  const emitSanitizedText = async (chunk: string) => {
    pendingTagBuffer += chunk;
    while (pendingTagBuffer.length > 0) {
      if (inThinkBlock) {
        const endIdx = pendingTagBuffer.indexOf("</think>");
        if (endIdx === -1) {
          // Keep tail in case </think> spans chunks
          if (pendingTagBuffer.length > 16) {
            pendingTagBuffer = pendingTagBuffer.slice(-8);
          }
          break;
        }
        inThinkBlock = false;
        pendingTagBuffer = pendingTagBuffer.slice(endIdx + 8);
      } else {
        const startIdx = pendingTagBuffer.indexOf("<think>");
        if (startIdx === -1) {
          // Hold last 6 chars in case "<think>" spans chunk boundary
          const safeLen = Math.max(0, pendingTagBuffer.length - 6);
          if (safeLen > 0) {
            const safe = pendingTagBuffer.slice(0, safeLen);
            content += safe;
            await emit({ type: "text_delta", text: safe });
            pendingTagBuffer = pendingTagBuffer.slice(safeLen);
          }
          break;
        }
        if (startIdx > 0) {
          const before = pendingTagBuffer.slice(0, startIdx);
          content += before;
          await emit({ type: "text_delta", text: before });
        }
        inThinkBlock = true;
        pendingTagBuffer = pendingTagBuffer.slice(startIdx + 7);
      }
    }
  };

  const flushRemainingText = async () => {
    if (!inThinkBlock && pendingTagBuffer.length > 0) {
      content += pendingTagBuffer;
      await emit({ type: "text_delta", text: pendingTagBuffer });
    }
    pendingTagBuffer = "";
  };

  const handlePayload = async (jsonStr: string) => {
    if (!jsonStr || jsonStr === "[DONE]") return;

    let event: Record<string, any>;
    try {
      event = JSON.parse(jsonStr);
    } catch {
      return;
    }

    if (event.error) {
      throw new GroqApiError(
        String(event.error.message || "Groq streaming error"),
        event.error.code ? String(event.error.code) : undefined,
        typeof event.error.status_code === "number" ? event.error.status_code : undefined
      );
    }

    const choice = event.choices?.[0];
    if (!choice?.delta) return;

    const delta = choice.delta;

    if (typeof delta.content === "string" && delta.content.length > 0) {
      await emitSanitizedText(delta.content);
    }

    if (Array.isArray(delta.tool_calls)) {
      for (const tc of delta.tool_calls) {
        const idx = typeof tc.index === "number" ? tc.index : 0;
        const existing = toolCallsByIndex.get(idx) ?? {
          callId: tc.id ? String(tc.id) : `call_${idx}`,
          name: tc.function?.name ? String(tc.function.name) : "",
          rawArgs: "",
        };

        if (tc.id) existing.callId = String(tc.id);
        if (tc.function?.name) existing.name = String(tc.function.name);
        if (typeof tc.function?.arguments === "string") {
          existing.rawArgs += tc.function.arguments;
        }
        toolCallsByIndex.set(idx, existing);
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("data:")) {
        await handlePayload(trimmed.slice(5).trim());
      }
    }
  }

  if (buffer.trim().startsWith("data:")) {
    await handlePayload(buffer.trim().slice(5).trim());
  }

  await flushRemainingText();

  const toolCalls = Array.from(toolCallsByIndex.entries())
    .sort(([a], [b]) => a - b)
    .map(([, call]) => call);

  return { content, toolCalls };
}

export async function runAgentConversationTurn(params: {
  env: WorkerBindings;
  messages: ChatMessageInput[];
  initialState: ConversationState;
  userTimeZone: string;
  confirmBookingSlot?: string;
  emit: (event: AgentSseEvent) => Promise<void>;
  deps?: ServiceDependencies;
}): Promise<ConversationState> {
  const {
    env,
    messages,
    userTimeZone,
    confirmBookingSlot,
    emit,
    deps = {},
  } = params;
  const fetchFn = deps.fetchImpl ?? fetch;
  const now = deps.now ? deps.now() : new Date();

  const apiKey = env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured on the Worker.");
  }

  let state: ConversationState = {
    ...params.initialState,
    turnCount: params.initialState.turnCount + 1,
    lead: mergeLeadDetails(params.initialState.lead, { timeZone: userTimeZone }),
    updatedAt: now.toISOString(),
  };

  const latestUserMsg =
    [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

  let activeModel = (env.GROQ_MODEL || DEFAULT_GROQ_MODEL).trim();
  const systemInstruction = buildSystemPrompt(state, now.toISOString(), userTimeZone);

  const recentMessages = messages.slice(-MAX_CONTEXT_MESSAGES);
  const chatMessages: Array<Record<string, unknown>> = [
    { role: "system", content: systemInstruction },
    ...recentMessages.map((m) => ({ role: m.role, content: m.content })),
  ];

  let fallbackAttempted = false;

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const bodyPayload: Record<string, unknown> = {
      model: activeModel,
      messages: chatMessages,
      tools: AGENT_TOOLS,
      tool_choice: "auto",
      temperature: 0.25,
      max_completion_tokens: 1024,
      stream: true,
    };

    applyReasoningConfig(bodyPayload, activeModel, env.GROQ_REASONING_EFFORT);

    let res = await fetchFn(GROQ_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(bodyPayload),
      signal: AbortSignal.timeout(GROQ_TIMEOUT_MS),
    });

    // Brief automatic retry once if Groq hits transient per-minute token burst
    if (res.status === 429) {
      const retryAfterSec = Math.min(
        Math.max(Number(res.headers.get("retry-after") || "3"), 1),
        5
      );
      await new Promise((r) => setTimeout(r, retryAfterSec * 1000));
      res = await fetchFn(GROQ_CHAT_COMPLETIONS_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify(bodyPayload),
        signal: AbortSignal.timeout(GROQ_TIMEOUT_MS),
      });
    }

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      if (
        !fallbackAttempted &&
        errBody.includes("tool_use_failed") &&
        activeModel !== DEFAULT_GROQ_MODEL
      ) {
        fallbackAttempted = true;
        activeModel = DEFAULT_GROQ_MODEL;
        round--;
        continue;
      }
      throw new Error(`Groq API error (${res.status}): ${errBody.slice(0, 240)}`);
    }

    let turnResult: StreamTurnResult;
    try {
      turnResult = await consumeGroqSseStream(res, emit);
    } catch (err) {
      // Groq occasionally emits tool_use_failed mid-stream on Qwen models; recover cleanly on gpt-oss-120b
      if (
        err instanceof GroqApiError &&
        err.code === "tool_use_failed" &&
        !fallbackAttempted
      ) {
        fallbackAttempted = true;
        if (activeModel !== DEFAULT_GROQ_MODEL) {
          activeModel = DEFAULT_GROQ_MODEL;
        }
        round--;
        continue;
      }
      throw err;
    }

    if (turnResult.toolCalls.length === 0) {
      if (!turnResult.content.trim()) {
        await emit({
          type: "text_delta",
          text: "I'm ready to help with Achaia Labs services, project proposals (/cyp), or scheduling a discovery call. What would you like to build?",
        });
      }
      break;
    }

    // Record assistant tool_calls turn in OpenAI chat format
    chatMessages.push({
      role: "assistant",
      content: turnResult.content || null,
      tool_calls: turnResult.toolCalls.map((call) => ({
        id: call.callId,
        type: "function",
        function: {
          name: call.name,
          arguments: call.rawArgs || "{}",
        },
      })),
    });

    for (const call of turnResult.toolCalls) {
      let argsObj: Record<string, unknown> = {};
      if (call.rawArgs) {
        try {
          argsObj = JSON.parse(call.rawArgs);
        } catch {
          argsObj = {};
        }
      }

      let toolOutput: unknown;

      if (call.name === "get_available_slots") {
        await emit({
          type: "tool_status",
          tool: "get_available_slots",
          status: "running",
          message: "Checking live calendar availability...",
        });

        const parsed = getAvailableSlotsToolSchema.safeParse({
          ...argsObj,
          timeZone: argsObj.timeZone || userTimeZone,
        });

        if (!parsed.success) {
          toolOutput = {
            error: "Invalid date parameters.",
            details: parsed.error.issues.map((i) => i.message),
          };
          await emit({
            type: "tool_status",
            tool: "get_available_slots",
            status: "failed",
            message: "Invalid date range for availability lookup.",
          });
        } else {
          try {
            const result = await fetchAvailableSlots(env, parsed.data, deps);
            const mergedSlots = Array.from(
              new Set([...state.offeredSlots, ...result.slots.map((s) => s.start)])
            ).slice(-24);

            state = {
              ...state,
              offeredSlots: mergedSlots,
              phase:
                state.phase === "booked"
                  ? "booked"
                  : result.slots.length > 0
                  ? "availability_checked"
                  : "scoping",
              updatedAt: new Date().toISOString(),
            };

            await emit({
              type: "slots",
              timeZone: result.timeZone,
              slots: result.slots,
            });
            await emit({
              type: "tool_status",
              tool: "get_available_slots",
              status: "completed",
              message: `Found ${result.slots.length} open slot(s).`,
            });

            toolOutput = {
              timeZone: result.timeZone,
              totalFound: result.slots.length,
              slots: result.slots.slice(0, 6).map((s) => ({
                start: s.start,
                label: s.label,
              })),
            };
          } catch (err) {
            const message =
              err instanceof Error ? err.message : "Failed to fetch calendar slots.";
            await emit({
              type: "tool_status",
              tool: "get_available_slots",
              status: "failed",
              message: "Calendar availability check unavailable right now.",
            });
            toolOutput = {
              error: message,
              fallbackUrl:
                env.PUBLIC_CALENDAR_URL || "https://www.achaialabs.tech/contact",
            };
          }
        }
      } else if (call.name === "save_lead_proposal") {
        await emit({
          type: "tool_status",
          tool: "save_lead_proposal",
          status: "running",
          message: "Saving your project brief...",
        });

        const parsed = saveLeadProposalToolSchema.safeParse({
          ...argsObj,
          timeZone: argsObj.timeZone || userTimeZone,
        });

        if (!parsed.success) {
          await emit({
            type: "tool_status",
            tool: "save_lead_proposal",
            status: "failed",
            message: "Could not validate project details.",
          });
          toolOutput = { error: "Validation failed", details: parsed.error.issues };
        } else {
          const updatedLead = mergeLeadDetails(state.lead, parsed.data);
          state = {
            ...state,
            lead: updatedLead,
            phase: state.phase === "discovery" ? "scoping" : state.phase,
            updatedAt: new Date().toISOString(),
          };

          try {
            const persistRes = await appendLeadRecordToSheet(
              env,
              {
                sessionId: state.sessionId,
                eventType: "proposal_captured",
                phase: state.phase,
                lead: updatedLead,
                booking: state.booking,
              },
              deps
            );
            state.leadPersisted = true;
            await emit({ type: "lead_saved", lead: updatedLead });
            await emit({
              type: "tool_status",
              tool: "save_lead_proposal",
              status: "completed",
              message: "Project brief saved.",
            });
            toolOutput = persistRes;
          } catch (err) {
            await emit({
              type: "tool_status",
              tool: "save_lead_proposal",
              status: "failed",
              message: "Unable to sync CRM sheet right now, continuing chat.",
            });
            toolOutput = {
              saved: false,
              error: err instanceof Error ? err.message : "Sheet error",
            };
          }
        }
      } else if (call.name === "create_booking") {
        await emit({
          type: "tool_status",
          tool: "create_booking",
          status: "running",
          message: "Verifying booking permissions...",
        });

        const candidateLead = mergeLeadDetails(state.lead, {
          name: typeof argsObj.name === "string" ? argsObj.name : undefined,
          email: typeof argsObj.email === "string" ? argsObj.email : undefined,
          phone: typeof argsObj.phone === "string" ? argsObj.phone : undefined,
          company: typeof argsObj.company === "string" ? argsObj.company : undefined,
          serviceVertical:
            typeof argsObj.serviceVertical === "string"
              ? argsObj.serviceVertical
              : undefined,
          proposalSummary:
            typeof argsObj.proposalSummary === "string"
              ? argsObj.proposalSummary
              : undefined,
          timeZone:
            typeof argsObj.timeZone === "string" ? argsObj.timeZone : userTimeZone,
        });

        const requestedStart = String(argsObj.start ?? confirmBookingSlot ?? "");
        const permission = evaluateBookingPermission({
          state,
          requestedStart,
          name: candidateLead.name,
          email: candidateLead.email,
          phone: candidateLead.phone,
          latestUserMessage: latestUserMsg,
          explicitSlotConfirmation: confirmBookingSlot,
        });

        if (!permission.allowed) {
          state = {
            ...state,
            lead: candidateLead,
            selectedSlot: requestedStart || state.selectedSlot,
            phase:
              state.offeredSlots.length > 0 && state.phase !== "booked"
                ? "awaiting_confirmation"
                : state.phase,
            updatedAt: new Date().toISOString(),
          };
          await emit({
            type: "tool_status",
            tool: "create_booking",
            status: "blocked",
            message: permission.reason,
          });
          toolOutput = {
            booked: false,
            blockedByPolicy: true,
            reason: permission.reason,
          };
        } else {
          const parsed = createBookingToolSchema.safeParse({
            ...argsObj,
            start: requestedStart,
            name: candidateLead.name,
            email: candidateLead.email,
            phone: candidateLead.phone,
            timeZone: candidateLead.timeZone || userTimeZone,
            company: candidateLead.company,
            serviceVertical: candidateLead.serviceVertical,
            proposalSummary: candidateLead.proposalSummary,
          });

          if (!parsed.success) {
            await emit({
              type: "tool_status",
              tool: "create_booking",
              status: "failed",
              message: "Missing or invalid booking fields.",
            });
            toolOutput = {
              booked: false,
              error: "Validation failed",
              details: parsed.error.issues,
            };
          } else {
            try {
              const booking = await createCalcomBooking(env, parsed.data, deps);
              state = applyBookingToState(
                {
                  ...state,
                  lead: candidateLead,
                },
                booking
              );

              try {
                await appendLeadRecordToSheet(
                  env,
                  {
                    sessionId: state.sessionId,
                    eventType: "meeting_booked",
                    phase: "booked",
                    lead: candidateLead,
                    booking,
                  },
                  deps
                );
                state.leadPersisted = true;
              } catch {
                // Booking already succeeded in Cal.com; do not fail booking response if Sheet write fails
              }

              await emit({ type: "booking", booking });
              await emit({
                type: "tool_status",
                tool: "create_booking",
                status: "completed",
                message: "Discovery call confirmed.",
              });

              toolOutput = { booked: true, booking };
            } catch (err) {
              const message =
                err instanceof Error ? err.message : "Booking creation failed.";
              await emit({
                type: "tool_status",
                tool: "create_booking",
                status: "failed",
                message: "Could not complete Cal.com booking.",
              });
              toolOutput = { booked: false, error: message };
            }
          }
        }
      } else {
        toolOutput = { error: `Unknown tool: ${call.name}` };
      }

      chatMessages.push({
        role: "tool",
        tool_call_id: call.callId,
        content: JSON.stringify(toolOutput),
      });
    }
  }

  return state;
}

