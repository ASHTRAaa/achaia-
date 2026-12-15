export type ChatRole = "user" | "assistant";

export type ConversationPhase =
  | "discovery"
  | "scoping"
  | "availability_checked"
  | "awaiting_confirmation"
  | "booked";

export type ServiceVertical =
  | "Shopify & E-Commerce"
  | "ERP & Business Systems"
  | "Application Development"
  | "AI & Workflow Automation"
  | "Custom Software Engineering";

export interface ChatMessageInput {
  role: ChatRole;
  content: string;
}

export interface LeadProposalDetails {
  name?: string;
  email?: string;
  company?: string;
  phone?: string;
  serviceVertical?: ServiceVertical | string;
  proposalSummary?: string;
  budgetRange?: string;
  timeline?: string;
  timeZone?: string;
}

export interface AvailableSlot {
  start: string;
  end?: string;
  label?: string;
}

export interface BookingConfirmation {
  bookingId: string;
  uid?: string;
  start: string;
  end?: string;
  timeZone: string;
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone?: string;
  meetingUrl?: string;
  status: string;
}

export interface ConversationState {
  sessionId: string;
  phase: ConversationPhase;
  turnCount: number;
  offeredSlots: string[];
  selectedSlot?: string;
  lead: LeadProposalDetails;
  leadPersisted: boolean;
  booking?: BookingConfirmation;
  updatedAt: string;
}

export interface ChatRequestPayload {
  sessionId: string;
  messages: ChatMessageInput[];
  stateToken?: string;
  timeZone?: string;
  pagePath?: string;
  confirmBookingSlot?: string;
}

export type AgentSseEvent =
  | {
      type: "meta";
      sessionId: string;
      phase: ConversationPhase;
    }
  | {
      type: "text_delta";
      text: string;
    }
  | {
      type: "tool_status";
      tool: "get_available_slots" | "create_booking" | "save_lead_proposal";
      status: "running" | "completed" | "blocked" | "failed";
      message?: string;
    }
  | {
      type: "slots";
      timeZone: string;
      slots: AvailableSlot[];
    }
  | {
      type: "booking";
      booking: BookingConfirmation;
    }
  | {
      type: "lead_saved";
      lead: LeadProposalDetails;
    }
  | {
      type: "state";
      state: ConversationState;
      stateToken: string;
    }
  | {
      type: "done";
    }
  | {
      type: "error";
      code: string;
      message: string;
    };

export const AGENT_LIMITS = {
  MAX_MESSAGES: 24,
  MAX_MESSAGE_LENGTH: 1500,
  MAX_ASSISTANT_MESSAGE_LENGTH: 8000,
  MAX_PAYLOAD_BYTES: 64 * 1024,
  MIN_SESSION_ID_LENGTH: 8,
  MAX_SESSION_ID_LENGTH: 64,
} as const;

