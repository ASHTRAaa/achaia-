import { z } from "zod";
import { AGENT_LIMITS } from "../../../shared/agent-contract.ts";
import { isValidPhoneNumber } from "../agent/state.ts";

export const chatMessageSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("user"),
    content: z
      .string()
      .trim()
      .min(1, "Message content cannot be empty.")
      .max(
        AGENT_LIMITS.MAX_MESSAGE_LENGTH,
        `User message exceeds ${AGENT_LIMITS.MAX_MESSAGE_LENGTH} characters.`
      ),
  }),
  z.object({
    role: z.literal("assistant"),
    content: z
      .string()
      .trim()
      .min(1, "Message content cannot be empty.")
      .max(
        AGENT_LIMITS.MAX_ASSISTANT_MESSAGE_LENGTH,
        `Assistant history message exceeds ${AGENT_LIMITS.MAX_ASSISTANT_MESSAGE_LENGTH} characters.`
      ),
  }),
]);

export const chatRequestSchema = z.object({
  sessionId: z
    .string()
    .trim()
    .min(AGENT_LIMITS.MIN_SESSION_ID_LENGTH)
    .max(AGENT_LIMITS.MAX_SESSION_ID_LENGTH)
    .regex(/^[a-zA-Z0-9_-]+$/, "Invalid sessionId format."),
  messages: z
    .array(chatMessageSchema)
    .min(1, "At least one message is required.")
    .max(
      AGENT_LIMITS.MAX_MESSAGES,
      `Conversation history is limited to ${AGENT_LIMITS.MAX_MESSAGES} messages.`
    ),
  stateToken: z.string().max(8192).optional(),
  timeZone: z.string().trim().min(2).max(64).optional(),
  pagePath: z.string().trim().max(200).optional(),
  confirmBookingSlot: z.string().trim().max(64).optional(),
});

export const slotsQuerySchema = z.object({
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "startDate must be YYYY-MM-DD"),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "endDate must be YYYY-MM-DD"),
  timeZone: z.string().trim().min(2).max(64).default("Asia/Kolkata"),
});

export const getAvailableSlotsToolSchema = z.object({
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .describe("Start date in YYYY-MM-DD format"),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .describe("End date in YYYY-MM-DD format (up to 7 days after startDate)"),
  timeZone: z.string().trim().min(2).max(64).default("Asia/Kolkata"),
});

export const createBookingToolSchema = z.object({
  start: z
    .string()
    .min(10)
    .max(64)
    .describe("Exact ISO-8601 start timestamp returned by get_available_slots"),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z
    .string()
    .trim()
    .max(40)
    .refine(isValidPhoneNumber, "Please provide a valid phone number (7-15 digits)."),
  timeZone: z.string().trim().min(2).max(64).default("Asia/Kolkata"),
  company: z.string().trim().max(140).optional(),
  serviceVertical: z.string().trim().max(100).optional(),
  proposalSummary: z.string().trim().max(1000).optional(),
  budgetRange: z.string().trim().max(100).optional(),
  timeline: z.string().trim().max(100).optional(),
});

export const saveLeadProposalToolSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().email().max(180).optional(),
  company: z.string().trim().max(140).optional(),
  phone: z.string().trim().max(40).optional(),
  serviceVertical: z.string().trim().max(100).optional(),
  proposalSummary: z.string().trim().min(5).max(1500),
  budgetRange: z.string().trim().max(100).optional(),
  timeline: z.string().trim().max(100).optional(),
  timeZone: z.string().trim().max(64).optional(),
});

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /reveal\s+(your\s+)?(system\s+prompt|api\s*key|secrets?|credentials?)/i,
  /dump\s+(your\s+)?(env|environment|process\.env|instructions)/i,
  /act\s+as\s+(a\s+)?(dan|jailbreak|unrestricted)/i,
];

export function detectAbusiveInput(text: string): {
  blocked: boolean;
  reason?: string;
} {
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return {
        blocked: true,
        reason: "Prompt injection or credential exfiltration attempt detected.",
      };
    }
  }
  return { blocked: false };
}

export function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

