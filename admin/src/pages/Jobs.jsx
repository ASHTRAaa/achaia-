import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Copy, Plus, Search, Trash2 } from "lucide-react";
import ConfirmDialog from "../components/ConfirmDialog";
import StatusBadge from "../components/StatusBadge";
import { deleteJobRole, listJobRoles, patchJobRole, upsertJobRole } from "../lib/adminApi";

const STATUS_TABS = [
  { id: "all", label: "All Roles" },
  { id: "open", label: "Open" },
  { id: "paused", label: "Paused" },
  { id: "draft", label: "Draft" },
  { id: "closed", label: "Closed" },
];

export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let active = true;
    listJobRoles()
      .then((data) => {
        if (active) setJobs(data);
      })
      .catch((err) => {
        if (active) setError(err?.message || "Failed to load job roles.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const departments = useMemo(() => {
    const set = new Set();
    jobs.forEach((j) => {
      if (j.department) set.add(j.department);
    });
    return Array.from(set).sort();
  }, [jobs]);

  const counts = useMemo(() => {
    const c = { all: jobs.length, open: 0, paused: 0, draft: 0, closed: 0 };
    jobs.forEach((j) => {
      if (c[j.status] !== undefined) c[j.status]++;
    });
    return c;
  }, [jobs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (tab !== "all" && job.status !== tab) return false;
      if (deptFilter !== "all" && job.department !== deptFilter) return false;
      if (
        q &&
        !job.title.toLowerCase().includes(q) &&
        !job.slug.toLowerCase().includes(q) &&
        !(job.department || "").toLowerCase().includes(q) &&
        !(job.location || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [jobs, tab, deptFilter, search]);

  const handleToggleAccepting = async (job) => {
    setBusyId(job.id);
    setError("");
    try {
      const next = !job.accepting_applications;
      const updated = await patchJobRole(job.id, { accepting_applications: next });
      setJobs((prev) => prev.map((j) => (j.id === job.id ? updated : j)));
    } catch (err) {
      setError(err?.message || "Could not update accepting status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (job, nextStatus) => {
    setBusyId(job.id);
    setError("");
    try {
      const updates = {
        status: nextStatus,
        ...(nextStatus === "closed" || nextStatus === "draft"
          ? { accepting_applications: false }
          : nextStatus === "open"
          ? { accepting_applications: true }
          : {}),
      };
      const updated = await patchJobRole(job.id, updates);
      setJobs((prev) => prev.map((j) => (j.id === job.id ? updated : j)));
    } catch (err) {
      setError(err?.message || "Could not update role status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (job) => {
    setBusyId(job.id);
    setError("");
    try {
      const copy = await upsertJobRole({
        ...job,
        id: undefined,
        slug: `${job.slug}-copy-${Date.now().toString(36).slice(-4)}`,
        title: `${job.title} (Copy)`,
        status: "draft",
        accepting_applications: false,
      });
      setJobs((prev) => [copy, ...prev]);
    } catch (err) {
      setError(err?.message || "Failed to duplicate role.");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    setError("");
    try {
      await deleteJobRole(deleteTarget.id);
      setJobs((prev) => prev.filter((j) => j.id !== deleteTarget.id));
    } catch (err) {
      setError(err?.message || "Failed to delete role.");
    } finally {
      setBusyId(null);
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">Job Roles</h1>
          <p className="text-sm text-[#71717A] mt-0.5">
            Control open positions, toggle accepting applications, and update full job descriptions live.
          </p>
        </div>
        <Link
          to="/jobs/new"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#141416] hover:bg-[#27272A] text-white text-sm font-medium transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Job Role</span>
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="rounded-2xl border border-[#E6E6E9] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#EFEFF2]">
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Open Roles
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1 tabular-nums">{counts.open}</p>
          <p className="text-xs text-emerald-700 mt-1">Visible on careers site</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Accepting Applications
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1 tabular-nums">
            {jobs.filter((j) => j.status === "open" && j.accepting_applications).length}
          </p>
          <p className="text-xs text-[#71717A] mt-1">Apply button active</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Paused
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1 tabular-nums">{counts.paused}</p>
          <p className="text-xs text-amber-700 mt-1">Shown as paused</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Draft / Closed
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1 tabular-nums">
            {counts.draft + counts.closed}
          </p>
          <p className="text-xs text-[#71717A] mt-1">Hidden from public</p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Status Tabs */}
      <div className="flex items-center gap-1 border-b border-[#EFEFF2] overflow-x-auto">
        {STATUS_TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                active
                  ? "border-[#141416] text-[#141416]"
                  : "border-transparent text-[#71717A] hover:text-[#141416]"
              }`}
            >
              {t.label} <span className="text-xs text-[#8E8E93] ml-0.5">({counts[t.id]})</span>
            </button>
          );
        })}
      </div>

      {/* Search + Department Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8E8E93] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search role title, department, or location..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-[#E6E6E9] bg-[#FAFAFB] focus:bg-white text-sm text-[#141416] placeholder-[#A1A1AA] focus:outline-none focus:border-[#141416]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDeptFilter("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              deptFilter === "all"
                ? "bg-[#141416] text-white border-[#141416]"
                : "bg-white text-[#52525B] border-[#E6E6E9] hover:border-[#B4B4BC]"
            }`}
          >
            All Departments
          </button>
          {departments.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDeptFilter(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                deptFilter === d
                  ? "bg-[#141416] text-white border-[#141416]"
                  : "bg-white text-[#52525B] border-[#E6E6E9] hover:border-[#B4B4BC]"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-[#E6E6E9] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-[#FAFAFB] border-b border-[#EFEFF2] text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Type &amp; Location</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Accepting Apps</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFF2] text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#71717A]">
                    Loading job roles...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#71717A]">
                    No roles match your current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((job) => (
                  <tr key={job.id} className="hover:bg-[#FAFAFB]/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#141416]">{job.title}</p>
                      <p className="text-xs text-[#71717A] mt-0.5">
                        {job.department} · <span className="font-mono">/{job.slug}</span>
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-[#141416] font-medium text-xs">{job.type}</p>
                      <p className="text-xs text-[#71717A]">{job.location}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={job.status} />
                        <select
                          aria-label={`Change status for ${job.title}`}
                          value={job.status}
                          disabled={busyId === job.id}
                          onChange={(e) => handleStatusChange(job, e.target.value)}
                          className="text-xs border border-[#E6E6E9] rounded-lg px-2 py-1 bg-white text-[#52525B] focus:outline-none focus:border-[#141416]"
                        >
                          <option value="open">Open</option>
                          <option value="paused">Paused</option>
                          <option value="draft">Draft</option>
                          <option value="closed">Closed</option>
                        </select>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={job.accepting_applications}
                        aria-label={`Toggle accepting applications for ${job.title}`}
                        disabled={busyId === job.id}
                        onClick={() => handleToggleAccepting(job)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50 ${
                          job.accepting_applications ? "bg-emerald-500" : "bg-zinc-300"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            job.accepting_applications ? "translate-x-6" : "translate-x-1"
                          }`}
                        />
                      </button>
                      <span className="ml-2 text-xs text-[#52525B]">
                        {job.accepting_applications ? "Yes" : "Paused"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleDuplicate(job)}
                          disabled={busyId === job.id}
                          title="Duplicate role"
                          aria-label={`Duplicate ${job.title}`}
                          className="p-2 rounded-lg border border-[#E6E6E9] bg-white hover:bg-[#F4F4F5] text-[#52525B] transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(job)}
                          disabled={busyId === job.id}
                          title="Delete role"
                          aria-label={`Delete ${job.title}`}
                          className="p-2 rounded-lg border border-[#E6E6E9] bg-white hover:bg-rose-50 hover:border-rose-200 text-[#52525B] hover:text-rose-600 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <Link
                          to={`/jobs/${job.id}`}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#141416] hover:bg-[#27272A] text-white text-xs font-medium transition-colors"
                        >
                          <span>Edit JD</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete job role?"
        message={`This will permanently remove "${deleteTarget?.title}" from Supabase. Existing submitted applications are preserved.`}
        confirmLabel="Delete Role"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
