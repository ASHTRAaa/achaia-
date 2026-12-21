import { useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  Mail,
  Phone,
  Search,
  Trash2,
  X,
} from "lucide-react";
import ConfirmDialog from "../components/ConfirmDialog";
import StatusBadge from "../components/StatusBadge";
import {
  createSignedCvUrl,
  deleteApplication,
  listApplications,
  updateApplicationStatus,
} from "../lib/adminApi";

const STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "new", label: "New" },
  { id: "reviewed", label: "Reviewed" },
  { id: "shortlisted", label: "Shortlisted" },
  { id: "hired", label: "Hired" },
  { id: "rejected", label: "Rejected" },
];

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function Applications() {
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [cvLoading, setCvLoading] = useState(false);

  useEffect(() => {
    let active = true;
    listApplications()
      .then((data) => {
        if (active) setApps(data);
      })
      .catch((err) => {
        if (active) setError(err?.message || "Failed to load applications.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const roles = useMemo(() => {
    const map = new Map();
    apps.forEach((a) => {
      if (a.role_slug && !map.has(a.role_slug)) {
        map.set(a.role_slug, a.role_title || a.role_slug);
      }
    });
    return Array.from(map.entries());
  }, [apps]);

  const counts = useMemo(() => {
    const c = { all: apps.length, new: 0, reviewed: 0, shortlisted: 0, hired: 0, rejected: 0 };
    apps.forEach((a) => {
      if (c[a.status] !== undefined) c[a.status]++;
    });
    return c;
  }, [apps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((a) => {
      if (tab !== "all" && a.status !== tab) return false;
      if (roleFilter !== "all" && a.role_slug !== roleFilter) return false;
      if (
        q &&
        !(a.name || "").toLowerCase().includes(q) &&
        !(a.email || "").toLowerCase().includes(q) &&
        !(a.role_title || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [apps, tab, roleFilter, search]);

  const handleStatusChange = async (app, nextStatus) => {
    setError("");
    try {
      const updated = await updateApplicationStatus(app.id, nextStatus);
      setApps((prev) => prev.map((a) => (a.id === app.id ? updated : a)));
      if (selected?.id === app.id) setSelected(updated);
    } catch (err) {
      setError(err?.message || "Could not update status.");
    }
  };

  const handleDownloadCv = async (app) => {
    if (!app?.cv_file_path) return;
    setCvLoading(true);
    setError("");
    try {
      const url = await createSignedCvUrl(app.cv_file_path, 600);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err?.message || "Could not generate CV download link.");
    } finally {
      setCvLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setError("");
    try {
      await deleteApplication(deleteTarget.id);
      setApps((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      if (selected?.id === deleteTarget.id) setSelected(null);
    } catch (err) {
      setError(err?.message || "Failed to delete application.");
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">Applications</h1>
        <p className="text-sm text-[#71717A] mt-0.5">
          Review candidate submissions, update pipeline stages, and download private CVs.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="rounded-2xl border border-[#E6E6E9] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#EFEFF2]">
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">Total</p>
          <p className="text-2xl font-semibold text-[#141416] mt-1 tabular-nums">{counts.all}</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Needs Review
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1 tabular-nums">{counts.new}</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Shortlisted
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1 tabular-nums">
            {counts.shortlisted}
          </p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">Hired</p>
          <p className="text-2xl font-semibold text-[#141416] mt-1 tabular-nums">{counts.hired}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Status Tabs */}
      <div className="flex items-center gap-1 border-b border-[#EFEFF2] overflow-x-auto">
        {STATUS_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
              tab === t.id
                ? "border-[#141416] text-[#141416]"
                : "border-transparent text-[#71717A] hover:text-[#141416]"
            }`}
          >
            {t.label} <span className="text-xs text-[#8E8E93] ml-0.5">({counts[t.id]})</span>
          </button>
        ))}
      </div>

      {/* Search + Role Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8E8E93] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search candidate name, email, or role..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-[#E6E6E9] bg-[#FAFAFB] focus:bg-white text-sm text-[#141416] focus:outline-none focus:border-[#141416]"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#52525B]"
        >
          <option value="all">All Positions</option>
          {roles.map(([slug, title]) => (
            <option key={slug} value={slug}>
              {title}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-[#E6E6E9] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[720px]">
            <thead>
              <tr className="bg-[#FAFAFB] border-b border-[#EFEFF2] text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                <th className="py-3 px-4">Candidate</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Applied</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFF2] text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#71717A]">
                    Loading applications...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#71717A]">
                    No applications match the current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((app) => (
                  <tr key={app.id} className="hover:bg-[#FAFAFB] transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#141416]">{app.name}</p>
                      <p className="text-xs text-[#71717A]">{app.email}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs font-medium text-[#141416]">{app.role_title}</p>
                      <p className="text-xs text-[#71717A]">{app.department || "—"}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#71717A] whitespace-nowrap">
                      {new Date(app.created_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={app.status} />
                        <select
                          aria-label={`Change status for ${app.name}`}
                          value={app.status}
                          onChange={(e) => handleStatusChange(app, e.target.value)}
                          className="text-xs border border-[#E6E6E9] rounded-lg px-2 py-1 bg-white text-[#52525B]"
                        >
                          <option value="new">New</option>
                          <option value="reviewed">Reviewed</option>
                          <option value="shortlisted">Shortlisted</option>
                          <option value="hired">Hired</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelected(app)}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#141416] hover:bg-[#27272A] text-white text-xs font-medium"
                        >
                          <span>Review</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Candidate Detail Slide-Over */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
            onClick={() => setSelected(null)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Application from ${selected.name}`}
            className="relative w-full max-w-lg bg-white h-full shadow-2xl border-l border-[#E6E6E9] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-[#EFEFF2] flex items-center justify-between">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-[#141416] truncate">{selected.name}</h2>
                <p className="text-xs text-[#71717A] truncate">{selected.role_title}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close drawer"
                className="p-2 rounded-lg text-[#71717A] hover:text-[#141416] hover:bg-[#F4F4F5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="flex items-center justify-between gap-4">
                <StatusBadge status={selected.status} />
                <select
                  value={selected.status}
                  onChange={(e) => handleStatusChange(selected, e.target.value)}
                  className="text-xs border border-[#E6E6E9] rounded-xl px-3 py-1.5 bg-white text-[#141416]"
                >
                  <option value="new">New</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="shortlisted">Shortlisted</option>
                  <option value="hired">Hired</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              <div className="rounded-xl border border-[#E6E6E9] bg-[#FAFAFB] p-4 space-y-2.5 text-sm">
                <a
                  href={`mailto:${selected.email}`}
                  className="flex items-center gap-2 text-[#141416] hover:text-[#315EFB]"
                >
                  <Mail className="w-4 h-4 text-[#71717A]" />
                  <span>{selected.email}</span>
                </a>
                <a
                  href={`tel:${selected.contact}`}
                  className="flex items-center gap-2 text-[#141416] hover:text-[#315EFB]"
                >
                  <Phone className="w-4 h-4 text-[#71717A]" />
                  <span>{selected.contact}</span>
                </a>
              </div>

              {/* CV Download */}
              <div className="rounded-xl border border-[#E6E6E9] p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                    Resume / CV
                  </p>
                  <p className="text-sm font-medium text-[#141416] truncate mt-0.5">
                    {selected.cv_file_name}
                  </p>
                  {selected.cv_file_size ? (
                    <p className="text-xs text-[#71717A]">{formatBytes(selected.cv_file_size)}</p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadCv(selected)}
                  disabled={cvLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#141416] hover:bg-[#27272A] text-white text-xs font-medium shrink-0 disabled:opacity-50"
                >
                  {cvLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Download</span>
                </button>
              </div>

              {/* Links */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                  Portfolio &amp; Socials
                </p>
                <div className="flex flex-col gap-1.5 text-sm">
                  {[
                    ["Portfolio", selected.portfolio],
                    ["LinkedIn", selected.linkedin],
                    ["Instagram", selected.instagram],
                    ...(selected.other_socials || []).map((u, i) => [`Link ${i + 1}`, u]),
                  ]
                    .filter(([, url]) => Boolean(url))
                    .map(([label, url]) => (
                      <a
                        key={`${label}-${url}`}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-between px-3 py-2 rounded-lg border border-[#E6E6E9] hover:border-[#315EFB] text-[#141416] hover:text-[#315EFB] transition-colors"
                      >
                        <span className="truncate">
                          <span className="text-xs text-[#71717A] mr-2">{label}</span>
                          {url}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 ml-2" />
                      </a>
                    ))}
                </div>
              </div>

              {/* Pitch */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                  Why should we hire you?
                </p>
                <div className="rounded-xl border border-[#E6E6E9] bg-[#FAFAFB] p-4 text-sm text-[#27272A] leading-relaxed whitespace-pre-wrap">
                  {selected.why_hire}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#EFEFF2] flex items-center justify-between">
              <button
                type="button"
                onClick={() => setDeleteTarget(selected)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
              <a
                href={`mailto:${selected.email}?subject=${encodeURIComponent(
                  `Achaia Labs — ${selected.role_title}`
                )}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#315EFB] hover:bg-[#254EDB] text-white text-xs font-medium"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Reply by Email</span>
              </a>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete application?"
        message={`Remove ${deleteTarget?.name}'s submission permanently from the database?`}
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

