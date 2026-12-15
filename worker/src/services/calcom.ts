import type { AvailableSlot, BookingConfirmation } from "../../../shared/agent-contract.ts";
import type { ServiceDependencies, WorkerBindings } from "../types/env.ts";

const CALCOM_TIMEOUT_MS = 10_000;

const resolvedEventTypeCache = new Map<string, number>();

export interface FetchSlotsInput {
  startDate: string;
  endDate: string;
  timeZone: string;
}

export interface CreateBookingInput {
  start: string;
  name: string;
  email: string;
  phone?: string;
  timeZone: string;
  company?: string;
  serviceVertical?: string;
  proposalSummary?: string;
}

function toE164IfValid(phone?: string): string | undefined {
  if (!phone) return undefined;
  const compact = phone.trim().replace(/[\s().-]+/g, "");
  return /^\+[1-9]\d{6,14}$/.test(compact) ? compact : undefined;
}

export function normalizeCalTimeZone(tz: string): string {
  const trimmed = tz.trim();
  if (trimmed === "Asia/Calcutta") return "Asia/Kolkata";
  if (trimmed === "Asia/Katmandu") return "Asia/Kathmandu";
  if (trimmed === "Asia/Rangoon") return "Asia/Yangon";
  if (trimmed === "Asia/Saigon") return "Asia/Ho_Chi_Minh";
  return trimmed;
}

async function resolveEventTypeId(
  rawIdOrSlug: string,
  calApiKey: string,
  baseUrl: string,
  fetchFn: typeof fetch
): Promise<number> {
  const trimmed = rawIdOrSlug.trim();

  if (/^\d+$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num) && num > 0) return num;
  }

  // Extract slug from either "30min" or "https://cal.com/user/30min"
  const slug = trimmed.split("/").filter(Boolean).pop() || trimmed;
  const cacheKey = `${calApiKey.slice(-8)}:${slug}`;
  const cached = resolvedEventTypeCache.get(cacheKey);
  if (cached) return cached;

  const res = await fetchFn(`${baseUrl}/event-types`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${calApiKey}`,
      "cal-api-version": "2024-06-14",
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(CALCOM_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(
      `Invalid CALCOM_EVENT_TYPE_ID "${trimmed}" and failed to resolve slug (${res.status}).`
    );
  }

  const json = (await res.json().catch(() => ({}))) as {
    data?: Array<{ id?: number; slug?: string }>;
  };
  const list = Array.isArray(json.data) ? json.data : [];
  const matched =
    list.find((et) => et.slug?.toLowerCase() === slug.toLowerCase()) ||
    list.find((et) => typeof et.id === "number");

  if (!matched?.id || !Number.isFinite(matched.id)) {
    throw new Error(
      `Could not resolve Cal.com event type ID for "${trimmed}". Please use the numeric ID.`
    );
  }

  resolvedEventTypeCache.set(cacheKey, matched.id);
  return matched.id;
}

function formatSlotLabel(isoStart: string, timeZone: string): string {
  try {
    const dt = new Date(isoStart);
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(dt);
  } catch {
    return isoStart;
  }
}

function clampDateRange(startDate: string, endDate: string): { startIso: string; endIso: string } {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  let end = new Date(`${endDate}T23:59:59.999Z`);

  if (Number.isNaN(start.getTime())) {
    throw new Error("Invalid startDate provided for Cal.com availability lookup.");
  }
  if (Number.isNaN(end.getTime()) || end < start) {
    end = new Date(start.getTime() + 5 * 24 * 60 * 60 * 1000);
  }

  // Cap range to 7 days maximum to avoid huge payloads
  const maxEnd = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  if (end > maxEnd) {
    end = maxEnd;
  }

  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

export async function fetchAvailableSlots(
  env: WorkerBindings,
  input: FetchSlotsInput,
  deps: ServiceDependencies = {}
): Promise<{ timeZone: string; slots: AvailableSlot[] }> {
  const fetchFn = deps.fetchImpl ?? fetch;

  const calApiKey = env.CALCOM_API_KEY?.trim();
  const calEventRaw = env.CALCOM_EVENT_TYPE_ID?.trim();
  if (!calApiKey || !calEventRaw) {
    throw new Error("Cal.com credentials are not configured on the server.");
  }

  const baseUrl = (env.CALCOM_API_BASE || "https://api.cal.com/v2").replace(/\/$/, "");
  const eventTypeId = await resolveEventTypeId(calEventRaw, calApiKey, baseUrl, fetchFn);
  const timeZone = normalizeCalTimeZone(input.timeZone);
  const { startIso, endIso } = clampDateRange(input.startDate, input.endDate);

  const url = new URL(`${baseUrl}/slots`);
  url.searchParams.set("eventTypeId", String(eventTypeId));
  url.searchParams.set("start", startIso);
  url.searchParams.set("end", endIso);
  url.searchParams.set("timeZone", timeZone);

  const res = await fetchFn(url.toString(), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${calApiKey}`,
      "cal-api-version": "2024-09-04",
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(CALCOM_TIMEOUT_MS),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Cal.com availability lookup failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await res.json()) as {
    data?: {
      slots?: Record<string, Array<{ time?: string; start?: string; end?: string }>>;
    } & Record<string, Array<{ time?: string; start?: string; end?: string }>>;
  };

  const slotMap = json?.data?.slots ?? json?.data ?? {};
  const collected: AvailableSlot[] = [];

  for (const entries of Object.values(slotMap)) {
    if (!Array.isArray(entries)) continue;
    for (const item of entries) {
      const start = item.time ?? item.start;
      if (!start) continue;
      collected.push({
        start,
        end: item.end,
        label: formatSlotLabel(start, timeZone),
      });
    }
  }

  collected.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

  return {
    timeZone,
    slots: collected.slice(0, 12),
  };
}

export async function createCalcomBooking(
  env: WorkerBindings,
  input: CreateBookingInput,
  deps: ServiceDependencies = {}
): Promise<BookingConfirmation> {
  const fetchFn = deps.fetchImpl ?? fetch;

  const calApiKey = env.CALCOM_API_KEY?.trim();
  const calEventRaw = env.CALCOM_EVENT_TYPE_ID?.trim();
  if (!calApiKey || !calEventRaw) {
    throw new Error("Cal.com booking credentials are not configured on the server.");
  }

  const baseUrl = (env.CALCOM_API_BASE || "https://api.cal.com/v2").replace(/\/$/, "");
  const eventTypeId = await resolveEventTypeId(calEventRaw, calApiKey, baseUrl, fetchFn);
  const timeZone = normalizeCalTimeZone(input.timeZone);

  const metadata: Record<string, string> = {
    source: "achaia-web-agent",
  };
  if (input.phone) metadata.phone = input.phone.trim().slice(0, 40);
  if (input.company) metadata.company = input.company.slice(0, 120);
  if (input.serviceVertical) metadata.serviceVertical = input.serviceVertical.slice(0, 100);
  if (input.proposalSummary) metadata.proposalSummary = input.proposalSummary.slice(0, 450);

  const attendeePhoneNumber = toE164IfValid(input.phone);

  const res = await fetchFn(`${baseUrl}/bookings`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${calApiKey}`,
      "cal-api-version": "2024-08-13",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      eventTypeId,
      start: new Date(input.start).toISOString(),
      attendee: {
        name: input.name,
        email: input.email,
        ...(attendeePhoneNumber ? { phoneNumber: attendeePhoneNumber } : {}),
        timeZone,
        language: "en",
      },
      metadata,
    }),
    signal: AbortSignal.timeout(CALCOM_TIMEOUT_MS),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    status?: string;
    message?: string;
    error?: { message?: string };
    data?: {
      id?: number | string;
      uid?: string;
      start?: string;
      end?: string;
      status?: string;
      meetingUrl?: string;
    };
  };

  if (!res.ok || !payload.data) {
    const errMsg =
      payload?.error?.message || payload?.message || `HTTP ${res.status}`;
    throw new Error(`Cal.com booking failed: ${errMsg}`);
  }

  return {
    bookingId: String(payload.data.id ?? payload.data.uid ?? ""),
    uid: payload.data.uid,
    start: payload.data.start || new Date(input.start).toISOString(),
    end: payload.data.end,
    timeZone,
    attendeeName: input.name,
    attendeeEmail: input.email,
    attendeePhone: input.phone?.trim() || undefined,
    meetingUrl: payload.data.meetingUrl,
    status: payload.data.status || "accepted",
  };
}
