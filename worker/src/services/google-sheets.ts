import type {
  BookingConfirmation,
  ConversationPhase,
  LeadProposalDetails,
} from "../../../shared/agent-contract.ts";
import type { ServiceDependencies, WorkerBindings } from "../types/env.ts";

const SHEETS_TIMEOUT_MS = 10_000;
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
  email: string;
}

let cachedToken: CachedToken | null = null;

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlEncodeJson(obj: unknown): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(JSON.stringify(obj)));
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const normalized = pem
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");

  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function createServiceAccountJwt(
  clientEmail: string,
  privateKeyPem: string,
  nowMs = Date.now()
): Promise<string> {
  const iat = Math.floor(nowMs / 1000);
  const exp = iat + 3600;

  const header = base64UrlEncodeJson({ alg: "RS256", typ: "JWT" });
  const claim = base64UrlEncodeJson({
    iss: clientEmail,
    scope: SHEETS_SCOPE,
    aud: GOOGLE_TOKEN_URL,
    exp,
    iat,
  });

  const unsigned = `${header}.${claim}`;
  const keyData = pemToArrayBuffer(privateKeyPem);
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    keyData,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(unsigned)
  );

  return `${unsigned}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;
}

async function getGoogleAccessToken(
  env: WorkerBindings,
  deps: ServiceDependencies
): Promise<string> {
  const fetchFn = deps.fetchImpl ?? fetch;
  const nowMs = deps.now ? deps.now().getTime() : Date.now();

  if (
    cachedToken &&
    cachedToken.email === env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
    cachedToken.expiresAtMs - 60_000 > nowMs
  ) {
    return cachedToken.accessToken;
  }

  const assertion = await createServiceAccountJwt(
    env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    env.GOOGLE_PRIVATE_KEY,
    nowMs
  );

  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion,
  });

  const res = await fetchFn(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(SHEETS_TIMEOUT_MS),
  });

  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
  };

  if (!res.ok || !json.access_token) {
    throw new Error(
      `Google OAuth token exchange failed (${res.status}): ${json.error_description || "Unknown error"}`
    );
  }

  cachedToken = {
    accessToken: json.access_token,
    expiresAtMs: nowMs + (json.expires_in ?? 3600) * 1000,
    email: env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
  };

  return json.access_token;
}

export interface PersistRecordInput {
  sessionId: string;
  eventType: "proposal_captured" | "meeting_booked";
  phase: ConversationPhase;
  lead: LeadProposalDetails;
  booking?: BookingConfirmation;
}

export async function appendLeadRecordToSheet(
  env: WorkerBindings,
  record: PersistRecordInput,
  deps: ServiceDependencies = {}
): Promise<{ saved: boolean; updatedRange?: string }> {
  const fetchFn = deps.fetchImpl ?? fetch;

  if (
    !env.GOOGLE_SERVICE_ACCOUNT_EMAIL ||
    !env.GOOGLE_PRIVATE_KEY ||
    !env.GOOGLE_SHEET_ID
  ) {
    throw new Error("Google Sheets credentials are not configured on the server.");
  }

  const accessToken = await getGoogleAccessToken(env, deps);
  const range = (env.GOOGLE_SHEET_RANGE || "Leads!A:K").trim();
  const sheetId = env.GOOGLE_SHEET_ID.trim();
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    sheetId
  )}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  const row = [
    new Date().toISOString(),
    record.sessionId,
    record.eventType,
    record.phase,
    record.lead.name || "",
    record.lead.email || "",
    record.lead.company || "",
    record.lead.phone || "",
    record.lead.serviceVertical || "",
    record.lead.proposalSummary || "",
    [
      record.lead.budgetRange ? `Budget: ${record.lead.budgetRange}` : "",
      record.lead.timeline ? `Timeline: ${record.lead.timeline}` : "",
      record.booking
        ? `Booked: ${record.booking.start} (${record.booking.timeZone}) [${record.booking.bookingId}]${
            record.booking.meetingUrl ? ` | Link: ${record.booking.meetingUrl}` : ""
          }`
        : "",
    ]
      .filter(Boolean)
      .join(" | "),
  ];

  const res = await fetchFn(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      majorDimension: "ROWS",
      values: [row],
    }),
    signal: AbortSignal.timeout(SHEETS_TIMEOUT_MS),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    updates?: { updatedRange?: string };
    error?: { message?: string };
  };

  if (!res.ok) {
    throw new Error(
      `Google Sheets append failed (${res.status}): ${payload?.error?.message || "Unknown error"}`
    );
  }

  return {
    saved: true,
    updatedRange: payload.updates?.updatedRange,
  };
}

