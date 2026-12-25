import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Archive,
  Copy,
  Eye,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Power,
  Search,
  Sparkles,
} from "lucide-react";
import {
  duplicateExperience,
  getExperienceSettings,
  listExperiences,
  patchExperience,
  setGlobalExperienceDisable,
} from "../lib/experienceApi";
import {
  THEME_REGISTRY,
  createDefaultExperience,
  formatInTimezone,
  getEffectiveStatus,
} from "../lib/experienceConfig";
import { useAuth } from "../context/AuthContext";
import StatusBadge from "../components/StatusBadge";
import ConfirmDialog from "../components/ConfirmDialog";
import LivePreviewModal from "../components/experience/LivePreviewModal";

const STATUS_FILTERS = [
  { key: "all", label: "All" },
  { key: "draft", label: "Draft" },
  { key: "scheduled", label: "Scheduled" },
  { key: "active", label: "Published" },
  { key: "expired", label: "Expired" },
  { key: "archived", label: "Archived" },
];

function summarizeTargetPages(targeting) {
  const mode = targeting?.pagesMode || "all";
  if (mode === "all") return "Entire website";
  if (mode === "home") return "Homepage only";
  const count = Array.isArray(targeting?.selectedPages) ? targeting.selectedPages.length : 0;
  return `${count} selected page${count === 1 ? "" : "s"}`;
}

export default function ExperienceStudio() {
  const { adminProfile } = useAuth();
  const navigate = useNavigate();
  const [experiences, setExperiences] = useState([]);
  const [settings, setSettings] = useState({ global_disable: false, disabled_reason: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("updated");
  const [previewExp, setPreviewExp] = useState(null);
  const [pendingArchive, setPendingArchive] = useState(null);
  const [pendingDisable, setPendingDisable] = useState(null);
  const [togglingGlobal, setTogglingGlobal] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([listExperiences(), getExperienceSettings()])
      .then(([expRows, cfg]) => {
        if (!active) return;
        setExperiences(expRows);
        setSettings(cfg);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.message ||
            "Failed to load Experience Studio. Make sure experience_studio_schema.sql has been run in Supabase."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const enriched = useMemo(
    () =>
      experiences.map((exp) => ({
        ...exp,
        effectiveStatus: getEffectiveStatus(exp),
      })),
    [experiences]
  );

  // Deterministic resolution matching backend get_active_experience()
  const activeExperience = useMemo(() => {
    if (settings.global_disable) return null;
    const eligible = enriched
      .filter((e) => e.effectiveStatus === "active")
      .sort((a, b) => {
        if ((b.priority || 0) !== (a.priority || 0)) {
          return (b.priority || 0) - (a.priority || 0);
        }
        return String(b.published_at || b.updated_at || "").localeCompare(
          String(a.published_at || a.updated_at || "")
        );
      });
    return eligible[0] || null;
  }, [enriched, settings.global_disable]);

  const counts = useMemo(() => {
    const scheduled = enriched.filter((e) => e.effectiveStatus === "scheduled").length;
    const draft = enriched.filter((e) => e.effectiveStatus === "draft").length;
    const expired = enriched.filter((e) => e.effectiveStatus === "expired").length;
    return { scheduled, draft, expired };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enriched.filter((e) => {
      if (statusFilter !== "all" && e.effectiveStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        String(e.name || "").toLowerCase().includes(q) ||
        String(e.theme || "").toLowerCase().includes(q) ||
        String(e.description || "").toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      if (sortBy === "name") return String(a.name).localeCompare(String(b.name));
      if (sortBy === "priority") return (b.priority || 0) - (a.priority || 0);
      if (sortBy === "start") {
        return String(b.starts_at || "").localeCompare(String(a.starts_at || ""));
      }
      return String(b.updated_at || "").localeCompare(String(a.updated_at || ""));
    });
  }, [enriched, search, sortBy, statusFilter]);

  const handleToggleGlobalDisable = async () => {
    setTogglingGlobal(true);
    setError("");
    try {
      const next = await setGlobalExperienceDisable(
        !settings.global_disable,
        !settings.global_disable ? "Disabled via Experience Studio kill switch" : "",
        adminProfile?.email
      );
      setSettings(next);
    } catch (err) {
      setError(err?.message || "Failed to update global disable switch.");
    } finally {
      setTogglingGlobal(false);
    }
  };

  const handleDuplicate = async (exp) => {
    try {
      const copy = await duplicateExperience(exp, adminProfile?.email);
      setExperiences((prev) => [copy, ...prev]);
    } catch (err) {
      setError(err?.message || "Failed to duplicate experience.");
    }
  };

  const handleArchiveConfirm = async () => {
    if (!pendingArchive) return;
    try {
      const updated = await patchExperience(
        pendingArchive.id,
        { status: "archived", archived_at: new Date().toISOString() },
        adminProfile?.email
      );
      setExperiences((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    } catch (err) {
      setError(err?.message || "Failed to archive experience.");
    } finally {
      setPendingArchive(null);
    }
  };

  const handleDisableCurrentConfirm = async () => {
    if (!pendingDisable) return;
    try {
      const updated = await patchExperience(
        pendingDisable.id,
        { status: "draft" },
        adminProfile?.email
      );
      setExperiences((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    } catch (err) {
      setError(err?.message || "Failed to disable experience.");
    } finally {
      setPendingDisable(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">
            Experience Studio
          </h1>
          <p className="text-sm text-[#71717A] mt-0.5">
            Create, preview, schedule, and publish seasonal experiences on achaialabs.tech.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleToggleGlobalDisable}
            disabled={togglingGlobal}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors ${
              settings.global_disable
                ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
                : "border-[#E6E6E9] bg-white text-[#52525B] hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50"
            }`}
          >
            <Power className="w-4 h-4" />
            <span>{settings.global_disable ? "Experiences Disabled" : "Emergency Disable"}</span>
          </button>
          <Link
            to="/experiences/assets"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6E6E9] bg-white hover:bg-[#F4F4F5] text-sm font-medium text-[#141416] transition-colors"
          >
            <ImageIcon className="w-4 h-4" />
            <span>Assets</span>
          </Link>
          <Link
            to="/experiences/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#141416] hover:bg-[#27272A] text-sm font-medium text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Create Experience</span>
          </Link>
        </div>
      </div>

      {settings.global_disable && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-rose-800">
            <span className="font-semibold">Emergency disable switch is ON.</span>{" "}
            All public seasonal experiences are temporarily suppressed.
          </div>
          <button
            type="button"
            onClick={handleToggleGlobalDisable}
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium shrink-0"
          >
            Re-enable Studio
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* A. Overview KPI Strip */}
      <div className="rounded-2xl border border-[#E6E6E9] bg-white grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#EFEFF2]">
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Currently Active
          </p>
          <p className="text-lg font-semibold text-[#141416] mt-1.5 truncate">
            {loading ? "—" : activeExperience ? activeExperience.name : "None"}
          </p>
          <p className="text-xs text-[#71717A] mt-1">
            {settings.global_disable
              ? "Paused by global switch"
              : activeExperience
              ? THEME_REGISTRY[activeExperience.theme]?.label || activeExperience.theme
              : "Default site appearance"}
          </p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Scheduled
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1.5 tabular-nums">
            {loading ? "—" : counts.scheduled}
          </p>
          <p className="text-xs text-indigo-700 mt-1">Waiting for start time</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Drafts
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1.5 tabular-nums">
            {loading ? "—" : counts.draft}
          </p>
          <p className="text-xs text-[#71717A] mt-1">In progress</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Recently Expired
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1.5 tabular-nums">
            {loading ? "—" : counts.expired}
          </p>
          <p className="text-xs text-amber-700 mt-1">Automatically reverted</p>
        </div>
      </div>

      {/* Featured Hands-On Workshop Banner */}
      <section className="rounded-2xl border border-[#26262E] bg-gradient-to-br from-[#11131C] via-[#121826] to-[#0C1F1B] p-5 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.06] border border-white/10 p-1.5 shrink-0 flex items-center justify-center">
            <img
              src="/experience-assets/achaia-xmas-doodle-tree.svg"
              alt="Achaia Christmas Doodle"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0 space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-300">
              <Sparkles className="w-3 h-3" />
              Interactive Workshop Starter
            </span>
            <h2 className="text-base sm:text-lg font-semibold tracking-tight text-white">
              Christmas 2026 — Achaia Doodle
            </h2>
            <p className="text-xs text-zinc-300 max-w-2xl leading-relaxed">
              Includes the geometric Achaia &ldquo;A&rdquo; Christmas tree emblem, architectural fairy-light garland,
              gliding Santa sleigh, layered snowfall, and bottom-left pine &amp; gifts overlay. Zero audio.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const base = createDefaultExperience("christmas");
              setPreviewExp({
                ...base,
                id: "workshop-christmas-2026",
                name: "Christmas 2026 — Achaia Doodle",
                thumbnail_url: "/experience-assets/achaia-xmas-doodle-tree.svg",
              });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview Doodle</span>
          </button>
          <Link
            to="/experiences/new?template=christmas"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-xs font-semibold text-[#0F1014] transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Open in Workshop</span>
          </Link>
        </div>
      </section>

      {/* B. Current Active Experience Card */}
      {activeExperience && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div
              className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${
                THEME_REGISTRY[activeExperience.theme]?.gradient || "from-zinc-900 to-zinc-800"
              } shrink-0 flex items-center justify-center text-white shadow-sm overflow-hidden`}
            >
              {activeExperience.thumbnail_url ? (
                <img
                  src={activeExperience.thumbnail_url}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                <Sparkles className="w-6 h-6 text-amber-300" />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Live on Website
                </span>
                <StatusBadge status="active" label="Published" />
                <span className="text-xs text-[#71717A]">
                  Priority {activeExperience.priority}
                </span>
              </div>
              <h2 className="text-lg font-semibold text-[#141416] truncate">
                {activeExperience.name}
              </h2>
              <p className="text-xs text-[#52525B]">
                Theme: {THEME_REGISTRY[activeExperience.theme]?.label || activeExperience.theme} ·{" "}
                Target: {summarizeTargetPages(activeExperience.targeting)} ·{" "}
                {activeExperience.starts_at
                  ? formatInTimezone(activeExperience.starts_at, activeExperience.timezone)
                  : "Immediate"}{" "}
                →{" "}
                {activeExperience.ends_at
                  ? formatInTimezone(activeExperience.ends_at, activeExperience.timezone)
                  : "No expiry"}
              </p>
              <p className="text-[11px] text-[#71717A]">
                Last modified: {formatInTimezone(activeExperience.updated_at, activeExperience.timezone)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate(`/experiences/${activeExperience.id}`)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6E6E9] bg-white hover:bg-[#F4F4F5] text-xs font-medium text-[#141416]"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewExp(activeExperience)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6E6E9] bg-white hover:bg-[#F4F4F5] text-xs font-medium text-[#141416]"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setPendingDisable(activeExperience)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-medium text-white"
            >
              <Power className="w-3.5 h-3.5" />
              <span>Disable</span>
            </button>
          </div>
        </section>
      )}

      {/* C. Experience Library */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                  statusFilter === f.key
                    ? "bg-[#141416] text-white"
                    : "bg-[#F4F4F5] text-[#52525B] hover:text-[#141416]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search experiences..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs text-[#141416] focus:outline-none focus:ring-2 focus:ring-[#141416]/10"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort experiences"
              className="px-2.5 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs text-[#141416]"
            >
              <option value="updated">Recent</option>
              <option value="priority">Priority</option>
              <option value="start">Start date</option>
              <option value="name">Name</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#71717A]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading experiences...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D4D4D8] p-12 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[#F4F4F5] mx-auto flex items-center justify-center text-[#71717A]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#141416]">No experiences found</p>
              <p className="text-xs text-[#71717A] mt-0.5">
                {experiences.length === 0
                  ? "Create your first seasonal campaign like New Year 2027 or Christmas snowfall."
                  : "Try adjusting your search query or status filter."}
              </p>
            </div>
            {experiences.length === 0 && (
              <Link
                to="/experiences/new"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#141416] text-white text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Experience</span>
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((exp) => {
              const theme = THEME_REGISTRY[exp.theme] || THEME_REGISTRY.custom;
              return (
                <article
                  key={exp.id}
                  className="rounded-2xl border border-[#E6E6E9] bg-white overflow-hidden flex flex-col hover:border-[#C4C4CC] transition-colors"
                >
                  {/* Thumbnail */}
                  <div
                    className={`h-32 bg-gradient-to-br ${theme.gradient} relative flex items-end p-4 overflow-hidden`}
                  >
                    {exp.thumbnail_url && (
                      <img
                        src={exp.thumbnail_url}
                        alt=""
                        className="absolute inset-0 w-full h-full object-cover opacity-55"
                      />
                    )}
                    <div className="relative z-10 flex items-center justify-between w-full gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-sm text-[11px] font-medium text-white border border-white/15">
                        {theme.label}
                      </span>
                      <StatusBadge
                        status={exp.effectiveStatus}
                        label={
                          exp.effectiveStatus === "active"
                            ? "Published"
                            : undefined
                        }
                      />
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-4 flex-1 flex flex-col gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#141416] truncate">
                        {exp.name}
                      </h3>
                      <p className="text-xs text-[#71717A] mt-0.5 line-clamp-2">
                        {exp.description || theme.tagline}
                      </p>
                    </div>

                    <div className="text-[11px] text-[#52525B] space-y-1 bg-[#FAFAFB] rounded-xl p-2.5 border border-[#EFEFF2]">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#71717A]">Start:</span>
                        <span className="font-medium truncate">
                          {exp.starts_at
                            ? formatInTimezone(exp.starts_at, exp.timezone)
                            : "Immediate"}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#71717A]">End:</span>
                        <span className="font-medium truncate">
                          {exp.ends_at
                            ? formatInTimezone(exp.ends_at, exp.timezone)
                            : "No expiry"}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#71717A]">Priority:</span>
                        <span className="font-medium">{exp.priority}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-auto pt-1 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => navigate(`/experiences/${exp.id}`)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141416] hover:bg-[#27272A] text-white text-xs font-medium transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewExp(exp)}
                        title="Preview"
                        aria-label={`Preview ${exp.name}`}
                        className="p-1.5 rounded-lg border border-[#E6E6E9] hover:bg-[#F4F4F5] text-[#52525B]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(exp)}
                        title="Duplicate"
                        aria-label={`Duplicate ${exp.name}`}
                        className="p-1.5 rounded-lg border border-[#E6E6E9] hover:bg-[#F4F4F5] text-[#52525B]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {exp.status !== "archived" && (
                        <button
                          type="button"
                          onClick={() => setPendingArchive(exp)}
                          title="Archive"
                          aria-label={`Archive ${exp.name}`}
                          className="p-1.5 rounded-lg border border-[#E6E6E9] hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-[#52525B]"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <LivePreviewModal
        open={Boolean(previewExp)}
        onClose={() => setPreviewExp(null)}
        experience={previewExp}
      />

      <ConfirmDialog
        open={Boolean(pendingArchive)}
        title="Archive experience?"
        message={`"${pendingArchive?.name}" will be moved to Archived and will no longer appear on the public website.`}
        confirmLabel="Archive"
        onConfirm={handleArchiveConfirm}
        onCancel={() => setPendingArchive(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingDisable)}
        title="Disable active experience?"
        message={`"${pendingDisable?.name}" will be reverted to Draft and the public website will immediately return to its normal appearance.`}
        confirmLabel="Disable Now"
        onConfirm={handleDisableCurrentConfirm}
        onCancel={() => setPendingDisable(null)}
      />
    </div>
  );
}
