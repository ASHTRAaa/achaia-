const STYLE_MAP = {
  open: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500", label: "Open" },
  published: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500", label: "Published" },
  active: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500", label: "Active" },
  hired: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500", label: "Hired" },
  accepting: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500", label: "Accepting" },

  scheduled: { bg: "bg-indigo-50", text: "text-indigo-700", dot: "bg-indigo-500", label: "Scheduled" },
  paused: { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500", label: "Paused" },
  expired: { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500", label: "Expired" },
  reviewed: { bg: "bg-blue-50", text: "text-blue-700", dot: "bg-blue-500", label: "Reviewed" },
  shortlisted: { bg: "bg-indigo-50", text: "text-indigo-700", dot: "bg-indigo-500", label: "Shortlisted" },
  new: { bg: "bg-sky-50", text: "text-sky-700", dot: "bg-sky-500", label: "New" },

  draft: { bg: "bg-zinc-100", text: "text-zinc-700", dot: "bg-zinc-400", label: "Draft" },
  disabled: { bg: "bg-rose-50", text: "text-rose-700", dot: "bg-rose-500", label: "Disabled" },
  closed: { bg: "bg-rose-50", text: "text-rose-700", dot: "bg-rose-500", label: "Closed" },
  rejected: { bg: "bg-rose-50", text: "text-rose-700", dot: "bg-rose-500", label: "Rejected" },
  archived: { bg: "bg-zinc-100", text: "text-zinc-600", dot: "bg-zinc-400", label: "Archived" },
};

export default function StatusBadge({ status, label }) {
  const key = String(status || "draft").toLowerCase();
  const cfg = STYLE_MAP[key] || STYLE_MAP.draft;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${cfg.bg} ${cfg.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
      <span>{label || cfg.label}</span>
    </span>
  );
}

