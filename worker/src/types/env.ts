import type { AvailableSlot, BookingConfirmation, LeadProposalDetails } from "../../../shared/agent-contract.ts";

export interface WorkerBindings {
  // Public / Wrangler [vars]
  GROQ_MODEL?: string;
  GROQ_REASONING_EFFORT?: string;
  GOOGLE_SHEET_RANGE?: string;
  CALCOM_API_BASE?: string;
  ALLOWED_ORIGINS?: string;
  PUBLIC_CALENDAR_URL?: string;

  // Secrets (stored via `wrangler secret put` or `.dev.vars`)
  GROQ_API_KEY: string;
  CALCOM_API_KEY: string;
  CALCOM_EVENT_TYPE_ID: string;
  GOOGLE_SERVICE_ACCOUNT_EMAIL: string;
  GOOGLE_PRIVATE_KEY: string;
  GOOGLE_SHEET_ID: string;
  SESSION_SIGNING_SECRET?: string;
}

export interface ServiceDependencies {
  fetchImpl?: typeof fetch;
  now?: () => Date;
}

export interface AgentToolResultMap {
  get_available_slots: {
    timeZone: string;
    slots: AvailableSlot[];
  };
  create_booking: {
    booking: BookingConfirmation;
  };
  save_lead_proposal: {
    saved: boolean;
    lead: LeadProposalDetails;
    updatedRow?: string;
  };
}
