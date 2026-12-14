import type {
  BookingConfirmation,
  ConversationState,
  LeadProposalDetails,
} from "../../../shared/agent-contract.ts";

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export function createInitialState(sessionId: string, timeZone?: string): ConversationState {
  return {
    sessionId,
    phase: "discovery",
    turnCount: 0,
    offeredSlots: [],
    lead: timeZone ? { timeZone } : {},
    leadPersisted: false,
    updatedAt: new Date().toISOString(),
  };
}

export async function signStateToken(
  state: ConversationState,
  secret: string
): Promise<string> {
  const payloadBytes = textEncoder.encode(JSON.stringify(state));
  const payloadB64 = toBase64Url(payloadBytes);
  const key = await importHmacKey(secret);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    textEncoder.encode(payloadB64)
  );
  const sigB64 = toBase64Url(new Uint8Array(signature));
  return `${payloadB64}.${sigB64}`;
}

export async function verifyStateToken(
  token: string | undefined,
  expectedSessionId: string,
  secret: string
): Promise<ConversationState | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  try {
    const key = await importHmacKey(secret);
    const sigBytes = fromBase64Url(sigB64);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes,
      textEncoder.encode(payloadB64)
    );
    if (!valid) return null;

    const decoded = JSON.parse(
      textDecoder.decode(fromBase64Url(payloadB64))
    ) as ConversationState;

    if (!decoded || decoded.sessionId !== expectedSessionId) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function mergeLeadDetails(
  existing: LeadProposalDetails,
  incoming: Partial<LeadProposalDetails>
): LeadProposalDetails {
  const cleaned: LeadProposalDetails = { ...existing };
  for (const [k, v] of Object.entries(incoming)) {
    if (typeof v === "string" && v.trim().length > 0) {
      (cleaned as Record<string, string>)[k] = v.trim();
    }
  }
  return cleaned;
}

const EXPLICIT_CONFIRMATION_REGEX =
  /\b(yes|yeah|yep|confirm|confirmed|book\s*it|book\s*this|book\s*that|schedule\s*it|go\s*ahead|sounds\s*good|lock\s*it\s*in|please\s*book|proceed)\b/i;

export function isValidPhoneNumber(phone?: string): boolean {
  if (!phone) return false;
  const trimmed = phone.trim();
  if (trimmed.length < 7 || trimmed.length > 32) return false;
  if (!/^[+\d\s().-]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export interface BookingPermissionResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Deterministic server-side booking gate.
 * Prevents the LLM from creating unverified, duplicate, or unconfirmed bookings.
 */
export function evaluateBookingPermission(params: {
  state: ConversationState;
  requestedStart: string;
  name?: string;
  email?: string;
  phone?: string;
  latestUserMessage: string;
  explicitSlotConfirmation?: string;
}): BookingPermissionResult {
  const {
    state,
    requestedStart,
    name,
    email,
    phone,
    latestUserMessage,
    explicitSlotConfirmation,
  } = params;

  if (state.booking?.bookingId) {
    return {
      allowed: false,
      reason: `A meeting is already confirmed for this session (${state.booking.start}). Do not create duplicate bookings.`,
    };
  }

  if (state.offeredSlots.length === 0) {
    return {
      allowed: false,
      reason: "Live Cal.com availability has not been checked yet. Call get_available_slots first and present real options to the visitor.",
    };
  }

  const normalizedRequested = new Date(requestedStart).toISOString();
  const isOffered = state.offeredSlots.some((slot) => {
    try {
      return new Date(slot).toISOString() === normalizedRequested;
    } catch {
      return slot === requestedStart;
    }
  });

  if (!isOffered) {
    return {
      allowed: false,
      reason: `Requested slot "${requestedStart}" is not among the verified available slots (${state.offeredSlots.slice(0, 5).join(", ")}). Ask the visitor to choose one of the available slots.`,
    };
  }

  if (!name || name.trim().length < 2) {
    return {
      allowed: false,
      reason: "Attendee full name is missing. Ask the visitor for their name before booking.",
    };
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return {
      allowed: false,
      reason: "A valid attendee email address is required before creating a booking. Ask the visitor for their email.",
    };
  }

  if (!isValidPhoneNumber(phone)) {
    return {
      allowed: false,
      reason: "A valid attendee phone number is required before creating a booking. Ask the visitor for their phone number (with country code).",
    };
  }

  const uiSlotConfirmed =
    Boolean(explicitSlotConfirmation) &&
    (() => {
      try {
        return new Date(explicitSlotConfirmation!).toISOString() === normalizedRequested;
      } catch {
        return explicitSlotConfirmation === requestedStart;
      }
    })();

  const textConfirmed = EXPLICIT_CONFIRMATION_REGEX.test(latestUserMessage);

  if (!uiSlotConfirmed && !textConfirmed) {
    return {
      allowed: false,
      reason:
        "Explicit user confirmation is required before finalizing the booking. Recap the date/time, attendee name, email, phone number, and topic, and ask the visitor to confirm.",
    };
  }

  return { allowed: true };
}

export function applyBookingToState(
  state: ConversationState,
  booking: BookingConfirmation
): ConversationState {
  return {
    ...state,
    phase: "booked",
    selectedSlot: booking.start,
    booking,
    updatedAt: new Date().toISOString(),
  };
}

