import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion as Motion, useReducedMotion } from "framer-motion";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";
import {
  Bot,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  Send,
  Square,
  X,
} from "lucide-react";
import { streamAgentChat } from "../../lib/agentClient";
import { AGENT_LIMITS } from "../../../shared/agent-contract.ts";

const STORAGE_KEY = "achaia-agent-session-v1";
const TEASER_STORAGE_KEY = "achaia-agent-teaser-dismissed-v1";
const LAUNCHER_LOTTIE_SRC = "/team-assets/Voice%20Assistant%20%20Ai%20Chatbot.lottie";

const QUICK_PROMPTS = [
  "What services does Achaia Labs offer?",
  "I want to submit a project proposal",
  "Book a discovery call this week",
  "How do you handle AI workflow automation?",
];

function createSessionId() {
  const rand =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, "")
      : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  return `ach_${rand.slice(0, 24)}`;
}

function getVisitorTimeZone() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
    return tz === "Asia/Calcutta" ? "Asia/Kolkata" : tz;
  } catch {
    return "Asia/Kolkata";
  }
}

function renderInline(text) {
  const tokenRegex =
    /(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)]+|\/(?:services|work|products|about|contact|cyp)(?:\/[a-z0-9-]+)?)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[#141418] border border-[#2E2E38] font-mono text-[11px] text-[#9EB5FF]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("http://") || part.startsWith("https://")) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#6B8FFF] underline underline-offset-2 hover:text-white break-all"
        >
          {part}
        </a>
      );
    }
    if (
      /^\/(?:services|work|products|about|contact|cyp)(?:\/[a-z0-9-]+)?$/.test(
        part
      )
    ) {
      return (
        <Link
          key={idx}
          to={part}
          className="text-[#6B8FFF] underline underline-offset-2 hover:text-white font-medium"
        >
          {part}
        </Link>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function parseTableCells(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

function isTableSeparator(line) {
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(line.trim());
}

function formatMessageText(text) {
  if (!text) return null;
  const lines = text.split(/\r?\n/);
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="border-[#2E2E38] my-2" />);
      i++;
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <h4
          key={`h-${i}`}
          className="text-xs sm:text-[13px] font-semibold text-white mt-2.5 first:mt-0 mb-1 tracking-tight"
        >
          {renderInline(headingMatch[2])}
        </h4>
      );
      i++;
      continue;
    }

    // Markdown tables
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = parseTableCells(trimmed);
      i += 2; // Skip header + separator
      const rows = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(parseTableCells(lines[i]));
        i++;
      }

      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-2 overflow-x-auto rounded-xl border border-[#2D2D38] bg-[#15151B]"
        >
          <table className="w-full text-left border-collapse text-[11px] sm:text-xs">
            <thead>
              <tr className="border-b border-[#2D2D38] bg-[#1D1D25]">
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-2.5 py-2 font-semibold text-white">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="border-b last:border-b-0 border-[#262630]"
                >
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-2.5 py-2 align-top text-[#D4D4DC]"
                    >
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Bullet lists (- or *)
    if (/^[-*]\s+/.test(trimmed)) {
      const listItems = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="space-y-1 my-1.5 pl-4 list-disc marker:text-[#315EFB]">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered lists (1. 2. ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const listItems = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="space-y-1 my-1.5 pl-4 list-decimal marker:text-[#6B8FFF]">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Standard paragraph
    blocks.push(
      <p key={`p-${i}`} className="my-1 first:mt-0 last:mb-0 leading-relaxed">
        {renderInline(trimmed)}
      </p>
    );
    i++;
  }

  return <div className="space-y-1">{blocks}</div>;
}

const PHASE_LABELS = {
  discovery: "Ready",
  scoping: "Scoping",
  availability_checked: "Slots Open",
  awaiting_confirmation: "Confirming",
  booked: "Call Booked",
};

const AchaiaAgentWidget = () => {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [toolStatus, setToolStatus] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const [sessionId, setSessionId] = useState(() => createSessionId());
  const [stateToken, setStateToken] = useState(undefined);
  const [agentState, setAgentState] = useState({
    phase: "discovery",
    lead: {},
    booking: null,
  });

  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi — I'm the Achaia Labs Assistant. Ask me about our Shopify, ERP, mobile app, or AI automation engineering, share your project scope, or schedule a discovery call directly here.",
      slots: null,
      booking: null,
      leadSaved: false,
    },
  ]);

  // Quick inline slot confirmation modal state when user clicks a slot without details yet
  const [pendingSlot, setPendingSlot] = useState(null);
  const [slotTimeZone, setSlotTimeZone] = useState(() => getVisitorTimeZone());
  const [confirmForm, setConfirmForm] = useState({
    name: "",
    email: "",
    phone: "",
    proposalSummary: "",
  });

  const prefersReducedMotion = useReducedMotion();
  const [teaserReady, setTeaserReady] = useState(false);
  const [teaserDismissed, setTeaserDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(TEASER_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const widgetRef = useRef(null);
  const pointerStartedOutsideRef = useRef(false);
  const dotLottieRef = useRef(null);
  const messagesEndRef = useRef(null);
  const abortControllerRef = useRef(null);

  // Restore lightweight session history from sessionStorage
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.sessionId && Array.isArray(parsed?.messages) && parsed.messages.length > 0) {
          setSessionId(parsed.sessionId);
          setMessages(parsed.messages);
          if (parsed.stateToken) setStateToken(parsed.stateToken);
          if (parsed.agentState) setAgentState(parsed.agentState);
        }
      }
    } catch {
      // Ignore storage read failures
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ sessionId, stateToken, agentState, messages })
      );
    } catch {
      // Ignore storage write failures
    }
  }, [sessionId, stateToken, agentState, messages]);

  useEffect(() => {
    if (teaserDismissed) return;
    const handleScroll = () => {
      if (window.scrollY > 120) {
        setTeaserReady(true);
      }
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [teaserDismissed]);

  const dismissTeaser = () => {
    setTeaserDismissed(true);
    try {
      sessionStorage.setItem(TEASER_STORAGE_KEY, "1");
    } catch {
      // Ignore storage write failures
    }
  };

  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener("achaia:open-agent", handleOpen);
    return () => window.removeEventListener("achaia:open-agent", handleOpen);
  }, []);

  useEffect(() => {
    const player = dotLottieRef.current;
    if (!player) return;
    if (isOpen) {
      player.pause?.();
    } else {
      player.play?.();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      pointerStartedOutsideRef.current = false;
      return;
    }

    const isOutsideWidget = (target) =>
      Boolean(widgetRef.current && target instanceof Node && !widgetRef.current.contains(target));

    const handlePointerDown = (event) => {
      pointerStartedOutsideRef.current = isOutsideWidget(event.target);
    };

    const handlePointerUp = (event) => {
      if (pointerStartedOutsideRef.current && isOutsideWidget(event.target)) {
        setIsOpen(false);
      }
      pointerStartedOutsideRef.current = false;
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, toolStatus, pendingSlot]);

  const userTimeZone = useMemo(() => getVisitorTimeZone(), []);

  const resetConversation = () => {
    abortControllerRef.current?.abort();
    const freshId = createSessionId();
    setIsStreaming(false);
    setToolStatus(null);
    setErrorMsg(null);
    setPendingSlot(null);
    setSessionId(freshId);
    setStateToken(undefined);
    setAgentState({ phase: "discovery", lead: {}, booking: null });
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content:
          "Hi — I'm the Achaia Labs Assistant. Ask me about our Shopify, ERP, mobile app, or AI automation engineering, share your project scope, or schedule a discovery call directly here.",
        slots: null,
        booking: null,
        leadSaved: false,
      },
    ]);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage clear failures
    }
  };

  const sendMessage = async (textOverride, options = {}) => {
    const textToSend = (textOverride ?? input).trim();
    if (!textToSend || isStreaming) return;

    if (textToSend.length > AGENT_LIMITS.MAX_MESSAGE_LENGTH) {
      setErrorMsg(
        `Please keep messages under ${AGENT_LIMITS.MAX_MESSAGE_LENGTH} characters.`
      );
      return;
    }

    setErrorMsg(null);
    if (!textOverride) setInput("");

    const userMsg = {
      id: `u_${Date.now()}`,
      role: "user",
      content: textToSend,
    };

    const assistantId = `a_${Date.now()}`;
    const assistantPlaceholder = {
      id: assistantId,
      role: "assistant",
      content: "",
      slots: null,
      booking: null,
      leadSaved: false,
    };

    const apiHistory = [...messages, userMsg]
      .filter((m) => m.id !== "welcome" && !m.isError && m.content.trim().length > 0)
      .slice(-12)
      .map((m) => ({
        role: m.role,
        content:
          m.role === "assistant"
            ? m.content.slice(0, AGENT_LIMITS.MAX_ASSISTANT_MESSAGE_LENGTH)
            : m.content,
      }));

    setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
    setIsStreaming(true);
    setToolStatus(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await streamAgentChat({
        payload: {
          sessionId,
          messages: apiHistory,
          stateToken,
          timeZone: userTimeZone,
          pagePath: location.pathname,
          confirmBookingSlot: options.confirmBookingSlot,
        },
        signal: controller.signal,
        onEvent: (event) => {
          if (event.type === "text_delta") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: m.content + event.text }
                  : m
              )
            );
          } else if (event.type === "tool_status") {
            setToolStatus(
              event.status === "running"
                ? { tool: event.tool, message: event.message }
                : null
            );
          } else if (event.type === "slots") {
            setSlotTimeZone(event.timeZone || userTimeZone);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, slots: event.slots } : m
              )
            );
          } else if (event.type === "booking") {
            setPendingSlot(null);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, booking: event.booking } : m
              )
            );
          } else if (event.type === "lead_saved") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, leadSaved: true } : m
              )
            );
          } else if (event.type === "state") {
            setStateToken(event.stateToken);
            setAgentState(event.state);
          } else if (event.type === "error") {
            setErrorMsg(event.message);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId && !m.content
                  ? { ...m, content: event.message, isError: true }
                  : m
              )
            );
          }
        },
      });
    } catch (err) {
      if (err?.name !== "AbortError") {
        const message =
          err instanceof Error
            ? err.message
            : "Connection interrupted. Please try again.";
        setErrorMsg(message);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && !m.content
              ? {
                  ...m,
                  content:
                    "I couldn't reach the assistant server right now. You can submit your scope at /cyp or book with us at /contact.",
                  isError: true,
                }
              : m
          )
        );
      }
    } finally {
      setIsStreaming(false);
      setToolStatus(null);
      abortControllerRef.current = null;
    }
  };

  const handleSlotClick = (slot) => {
    if (isStreaming || agentState?.booking) return;

    const existingLead = agentState?.lead || {};
    if (existingLead.name && existingLead.email && existingLead.phone) {
      sendMessage(
        `Yes, please confirm and book the ${slot.label || slot.start} (${slotTimeZone}) slot under ${existingLead.name} (${existingLead.email}, Phone: ${existingLead.phone}).`,
        { confirmBookingSlot: slot.start }
      );
      return;
    }

    setConfirmForm({
      name: existingLead.name || "",
      email: existingLead.email || "",
      phone: existingLead.phone || "",
      proposalSummary: existingLead.proposalSummary || "",
    });
    setPendingSlot(slot);
  };

  const submitSlotConfirmation = (e) => {
    e.preventDefault();
    const trimmedName = confirmForm.name.trim();
    const trimmedEmail = confirmForm.email.trim();
    const trimmedPhone = confirmForm.phone.trim();
    const phoneDigits = trimmedPhone.replace(/\D/g, "");

    if (!pendingSlot || !trimmedName || !trimmedEmail || !trimmedPhone) {
      return;
    }
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      setErrorMsg("Please enter a valid phone number (7-15 digits, e.g. +91 98765 43210).");
      return;
    }

    const chosen = pendingSlot;
    setErrorMsg(null);
    setPendingSlot(null);
    const topicPart = confirmForm.proposalSummary.trim()
      ? ` Project summary: ${confirmForm.proposalSummary.trim()}.`
      : "";
    sendMessage(
      `Yes, please confirm and book the ${chosen.label || chosen.start} (${slotTimeZone}) discovery call for ${trimmedName} (${trimmedEmail}, Phone: ${trimmedPhone}).${topicPart}`,
      { confirmBookingSlot: chosen.start }
    );
  };

  const hasStartedChat = messages.length > 1;

  return (
    <div ref={widgetRef} className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-50 font-sans">
      {/* ── Expanded Chat Panel ── */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Achaia Labs AI Assistant"
          className="mb-3 w-[380px] sm:w-[410px] max-w-[calc(100vw-24px)] h-[min(560px,calc(100dvh-96px))] sm:h-[580px] sm:max-h-[calc(100vh-105px)] rounded-3xl bg-[#141417] border border-[#2E2E36] shadow-[0_24px_70px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden text-[#F5F5F3]"
        >
          {/* Header */}
          <div className="px-5 py-4 bg-[#19191E] border-b border-[#2A2A32] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#315EFB]/15 border border-[#315EFB]/40 flex items-center justify-center text-[#315EFB] shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-white truncate">
                    Achaia Assistant
                  </p>
                  <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#24242C] border border-[#33333E] text-[#A6B8FF]">
                    {PHASE_LABELS[agentState?.phase] || "Ready"}
                  </span>
                </div>
                <p className="text-[11px] text-[#8A8A96] truncate">
                  Services • Proposals • Live Scheduling
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={resetConversation}
                title="Start new conversation"
                aria-label="Reset conversation"
                className="p-2 rounded-xl text-[#8A8A96] hover:text-white hover:bg-[#25252D] transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close assistant"
                aria-label="Close assistant"
                className="p-2 rounded-xl text-[#8A8A96] hover:text-white hover:bg-[#25252D] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs sm:text-[13px] leading-relaxed ${
                    msg.role === "user"
                      ? "bg-[#315EFB] text-white rounded-br-md"
                      : "bg-[#1D1D23] border border-[#2D2D36] text-[#E4E4E7] rounded-bl-md"
                  }`}
                >
                  {msg.content ? (
                    formatMessageText(msg.content)
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[#8A8A96]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#315EFB]" />
                      Thinking...
                    </span>
                  )}
                </div>

                {/* Lead Persisted Indicator */}
                {msg.leadSaved && (
                  <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-300">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Project brief logged with our team</span>
                  </div>
                )}

                {/* Interactive Live Cal.com Slot Chips */}
                {Array.isArray(msg.slots) && msg.slots.length > 0 && !agentState?.booking && (
                  <div className="mt-2.5 w-full max-w-[92%] rounded-2xl bg-[#191920] border border-[#2D2D38] p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-[#9A9AA6]">
                      <span className="inline-flex items-center gap-1 font-medium text-white">
                        <Clock className="w-3.5 h-3.5 text-[#315EFB]" />
                        Available Discovery Slots
                      </span>
                      <span className="font-mono text-[10px]">{slotTimeZone}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-0.5">
                      {msg.slots.map((slot) => (
                        <button
                          key={slot.start}
                          type="button"
                          disabled={isStreaming}
                          onClick={() => handleSlotClick(slot)}
                          className="text-left px-2.5 py-2 rounded-xl bg-[#22222B] hover:bg-[#315EFB] border border-[#32323E] hover:border-[#315EFB] text-[11px] text-[#E4E4E7] hover:text-white transition-all disabled:opacity-50"
                        >
                          {slot.label || slot.start}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Confirmed Cal.com Booking Card */}
                {msg.booking && (
                  <div className="mt-2.5 w-full max-w-[92%] rounded-2xl bg-emerald-950/35 border border-emerald-500/40 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold">
                      <CalendarCheck className="w-4 h-4 shrink-0" />
                      <span>Discovery Call Confirmed</span>
                    </div>
                    <p className="text-xs text-white font-medium">
                      {new Intl.DateTimeFormat("en-US", {
                        timeZone: msg.booking.timeZone || userTimeZone,
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      }).format(new Date(msg.booking.start))}{" "}
                      ({msg.booking.timeZone})
                    </p>
                    <p className="text-[11px] text-[#A6A6B2]">
                      Invite sent to {msg.booking.attendeeEmail}
                      {msg.booking.attendeePhone ? ` • ${msg.booking.attendeePhone}` : ""} • ID #{msg.booking.bookingId}
                    </p>
                    {msg.booking.meetingUrl && (
                      <a
                        href={msg.booking.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-[11px] font-semibold text-[#6B8FFF] hover:underline pt-0.5"
                      >
                        Open Meeting Link →
                      </a>
                    )}
                  </div>
                )}
              </div>
            ))}

            {/* Inline Quick Details Capture before Slot Booking */}
            {pendingSlot && (
              <form
                onSubmit={submitSlotConfirmation}
                className="rounded-2xl bg-[#1A1A22] border border-[#315EFB]/50 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-white">
                    Confirm slot: {pendingSlot.label || pendingSlot.start}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPendingSlot(null)}
                    className="text-[#8A8A96] hover:text-white"
                    aria-label="Cancel slot selection"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Your full name"
                  value={confirmForm.name}
                  onChange={(e) =>
                    setConfirmForm((p) => ({ ...p, name: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#121216] border border-[#2E2E38] text-xs text-white placeholder-[#6B6B76] focus:outline-none focus:border-[#315EFB]"
                />
                <input
                  type="email"
                  required
                  placeholder="Work email address"
                  value={confirmForm.email}
                  onChange={(e) =>
                    setConfirmForm((p) => ({ ...p, email: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#121216] border border-[#2E2E38] text-xs text-white placeholder-[#6B6B76] focus:outline-none focus:border-[#315EFB]"
                />
                <input
                  type="tel"
                  required
                  autoComplete="tel"
                  placeholder="Phone number (e.g. +91 98765 43210)"
                  value={confirmForm.phone}
                  onChange={(e) =>
                    setConfirmForm((p) => ({ ...p, phone: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#121216] border border-[#2E2E38] text-xs text-white placeholder-[#6B6B76] focus:outline-none focus:border-[#315EFB]"
                />
                <input
                  type="text"
                  placeholder="Brief project topic (optional)"
                  value={confirmForm.proposalSummary}
                  onChange={(e) =>
                    setConfirmForm((p) => ({
                      ...p,
                      proposalSummary: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#121216] border border-[#2E2E38] text-xs text-white placeholder-[#6B6B76] focus:outline-none focus:border-[#315EFB]"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#315EFB] hover:bg-[#254EDB] text-white text-xs font-semibold transition-colors"
                >
                  Confirm & Book Discovery Call
                </button>
              </form>
            )}

            {/* Quick Prompt Starters */}
            {!hasStartedChat && !isStreaming && (
              <div className="pt-1 space-y-1.5">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#6F6F7A] px-1">
                  Suggested topics
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="text-left text-[11px] px-3 py-1.5 rounded-full bg-[#1C1C22] hover:bg-[#25252E] border border-[#2E2E38] text-[#C8C8D0] hover:text-white transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Live Tool Execution Pill */}
            {toolStatus && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1B1F30] border border-[#315EFB]/40 text-[11px] text-[#A8BEFF]">
                <Loader2 className="w-3 h-3 animate-spin text-[#315EFB]" />
                <span>{toolStatus.message}</span>
              </div>
            )}

            {/* Error Banner */}
            {errorMsg && (
              <div className="rounded-xl bg-red-950/40 border border-red-500/30 px-3 py-2 text-[11px] text-red-200">
                {errorMsg}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-[#18181D] border-t border-[#2A2A32] flex items-end gap-2 shrink-0"
          >
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Ask about services, proposals, or book a call..."
              maxLength={AGENT_LIMITS.MAX_MESSAGE_LENGTH}
              className="flex-1 resize-none rounded-2xl bg-[#111114] border border-[#2D2D36] px-3.5 py-2.5 text-xs sm:text-[13px] text-white placeholder-[#6B6B76] focus:outline-none focus:border-[#315EFB] max-h-24"
            />
            {isStreaming ? (
              <button
                type="button"
                onClick={() => abortControllerRef.current?.abort()}
                aria-label="Stop response"
                className="p-2.5 rounded-2xl bg-[#272730] hover:bg-[#32323E] text-white transition-colors shrink-0"
              >
                <Square className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message"
                className="p-2.5 rounded-2xl bg-[#315EFB] hover:bg-[#254EDB] disabled:opacity-40 disabled:hover:bg-[#315EFB] text-white transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </form>
        </div>
      )}

      {/* ── Floating Launcher & Emerging Teaser Callout ── */}
      <div className="flex items-center justify-end gap-2 sm:gap-3">
        <AnimatePresence>
          {!isOpen && teaserReady && !teaserDismissed && !hasStartedChat && (
            <Motion.div
              role="status"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.72, x: 26, y: 10 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 1, scale: 1, x: 0, y: 0 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.84, x: 16, y: 6 }
              }
              transition={{ type: "spring", stiffness: 320, damping: 24 }}
              style={{ transformOrigin: "right center" }}
              className="relative max-w-[205px] sm:max-w-[254px] rounded-2xl bg-[#16161B]/95 backdrop-blur-md border border-[#2F2F3B] shadow-[0_14px_38px_rgba(0,0,0,0.65)] pl-3.5 pr-7 py-2.5 text-[#F5F5F3]"
            >
              {/* Speech tail pointing toward the Lottie orb */}
              <span
                aria-hidden="true"
                className="absolute -right-[7px] top-1/2 -translate-y-1/2 w-3.5 h-3.5 rotate-45 bg-[#16161B] border-r border-t border-[#2F2F3B]"
              />

              <button
                type="button"
                onClick={dismissTeaser}
                aria-label="Dismiss greeting"
                className="absolute top-2 right-2 p-1 rounded-full text-[#7C7C8A] hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={() => {
                  dismissTeaser();
                  setIsOpen(true);
                }}
                className="w-full text-left group cursor-pointer focus-visible:outline-none"
              >
                <p className="text-[11px] font-medium text-[#8FA8FF] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span>Hey there 👋</span>
                </p>
                <p className="mt-0.5 text-xs sm:text-[13px] font-semibold text-white leading-snug group-hover:text-[#B9C8FF] transition-colors">
                  Wanna grow your business?
                </p>
                <p className="mt-0.5 text-[11px] text-[#9A9AA6]">
                  Scope a project or book a quick call →
                </p>
              </button>
            </Motion.div>
          )}
        </AnimatePresence>

        {/* Persistent Launcher / Rotating-Cross Toggle Slot (no AnimatePresence mode="wait" lock) */}
        <div
          className={`relative flex items-center justify-center shrink-0 transition-[width,height] duration-200 ${
            isOpen ? "w-14 h-14" : "w-20 h-20 sm:w-[92px] sm:h-[92px]"
          }`}
        >
          {/* Animated Rotating-Cross Close Button (shown when open) */}
          <Motion.button
            type="button"
            onClick={() => setIsOpen(false)}
            title="Close Achaia Assistant"
            aria-label="Close Achaia Assistant"
            aria-hidden={!isOpen}
            tabIndex={isOpen ? 0 : -1}
            initial={false}
            animate={
              prefersReducedMotion
                ? { opacity: isOpen ? 1 : 0 }
                : { opacity: isOpen ? 1 : 0, scale: isOpen ? 1 : 0.55 }
            }
            whileHover={prefersReducedMotion || !isOpen ? undefined : { scale: 1.07 }}
            whileTap={prefersReducedMotion || !isOpen ? undefined : { scale: 0.92 }}
            transition={{ type: "spring", stiffness: 380, damping: 24 }}
            className={`group relative w-14 h-14 rounded-full bg-[#19191E] hover:bg-[#315EFB] border border-[#315EFB]/55 hover:border-[#5D82FF] text-white shadow-[0_12px_32px_rgba(49,94,251,0.38)] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315EFB] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0D0F] ${
              isOpen ? "pointer-events-auto" : "pointer-events-none"
            }`}
          >
            <Motion.span
              initial={false}
              animate={prefersReducedMotion ? undefined : { rotate: isOpen ? 0 : -90 }}
              transition={{ type: "spring", stiffness: 320, damping: 20 }}
              className="flex items-center justify-center"
            >
              <span className="flex items-center justify-center transition-transform duration-200 group-hover:rotate-90">
                <X className="w-5 h-5" strokeWidth={2.25} />
              </span>
            </Motion.span>
          </Motion.button>

          {/* Persistent Lottie Orb Open Button (shown when closed; kept mounted to avoid WASM re-init issues) */}
          <Motion.button
            type="button"
            onClick={() => {
              dismissTeaser();
              setIsOpen(true);
            }}
            title="Ask Achaia AI"
            aria-label="Open Achaia Assistant"
            aria-hidden={isOpen}
            tabIndex={isOpen ? -1 : 0}
            initial={false}
            animate={
              prefersReducedMotion
                ? { opacity: isOpen ? 0 : 1 }
                : { opacity: isOpen ? 0 : 1, scale: isOpen ? 0.55 : 1 }
            }
            whileHover={prefersReducedMotion || isOpen ? undefined : { scale: 1.06 }}
            whileTap={prefersReducedMotion || isOpen ? undefined : { scale: 0.94 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className={`absolute right-0 bottom-0 w-20 h-20 sm:w-[92px] sm:h-[92px] rounded-full flex items-center justify-center drop-shadow-[0_12px_28px_rgba(49,94,251,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315EFB] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0D0F] ${
              isOpen ? "pointer-events-none" : "pointer-events-auto"
            }`}
          >
            <span className="pointer-events-none block w-full h-full scale-[1.4]">
              <DotLottieReact
                src={LAUNCHER_LOTTIE_SRC}
                loop
                autoplay
                dotLottieRefCallback={(instance) => {
                  dotLottieRef.current = instance;
                }}
              />
            </span>
          </Motion.button>
        </div>
      </div>
    </div>
  );
};

export default AchaiaAgentWidget;
