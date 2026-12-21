import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Eye, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { getJobRole, slugify, upsertJobRole } from "../lib/adminApi";

const INITIAL_JOB = {
  title: "",
  slug: "",
  department: "Marketing & Operations",
  departmentsText: "Marketing, Operations",
  focus_area: "",
  type: "Full-Time",
  location: "Remote",
  is_remote: true,
  compensation: "",
  summary: "",
  about: "",
  responsibilities: [""],
  requirements: [""],
  nice_to_have: [""],
  status: "open",
  accepting_applications: true,
  sort_order: 0,
};

function ListEditor({ label, items, placeholder, onChange }) {
  const updateItem = (idx, value) => {
    onChange(items.map((item, i) => (i === idx ? value : item)));
  };
  const addItem = () => onChange([...items, ""]);
  const removeItem = (idx) => {
    onChange(items.length === 1 ? [""] : items.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
          {label}
        </label>
        <button
          type="button"
          onClick={addItem}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#315EFB] hover:underline"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add bullet</span>
        </button>
      </div>
      <div className="space-y-2">
        {items.map((item, idx) => (
          <div key={idx} className="flex items-start gap-2">
            <span className="text-xs font-mono text-[#A1A1AA] mt-2.5 w-5 text-right shrink-0">
              {idx + 1}.
            </span>
            <textarea
              rows={2}
              value={item}
              onChange={(e) => updateItem(idx, e.target.value)}
              placeholder={placeholder}
              className="flex-1 px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416] placeholder-[#A1A1AA] focus:outline-none focus:border-[#141416]"
            />
            <button
              type="button"
              onClick={() => removeItem(idx)}
              aria-label={`Remove item ${idx + 1}`}
              className="p-2 mt-1 rounded-lg text-[#A1A1AA] hover:text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function JobEditor() {
  const { id } = useParams();
  const isNew = !id || id === "new";
  const navigate = useNavigate();

  const [form, setForm] = useState(INITIAL_JOB);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    if (isNew) return;
    let active = true;
    getJobRole(id)
      .then((role) => {
        if (!active) return;
        setForm({
          id: role.id,
          title: role.title || "",
          slug: role.slug || "",
          department: role.department || "",
          departmentsText: Array.isArray(role.departments) ? role.departments.join(", ") : "",
          focus_area: role.focus_area || "",
          type: role.type || "Full-Time",
          location: role.location || "Remote",
          is_remote: Boolean(role.is_remote),
          compensation: role.compensation || "",
          summary: role.summary || "",
          about: role.about || "",
          responsibilities: role.responsibilities?.length ? role.responsibilities : [""],
          requirements: role.requirements?.length ? role.requirements : [""],
          nice_to_have: role.nice_to_have?.length ? role.nice_to_have : [""],
          status: role.status || "draft",
          accepting_applications: Boolean(role.accepting_applications),
          sort_order: role.sort_order ?? 0,
        });
      })
      .catch((err) => {
        if (active) setError(err?.message || "Failed to load role.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, isNew]);

  const handleTitleChange = (title) => {
    setForm((prev) => ({
      ...prev,
      title,
      ...(slugTouched ? {} : { slug: slugify(title) }),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError("Role title is required.");
      return;
    }
    setSaving(true);
    setError("");
    setSavedToast(false);

    try {
      const saved = await upsertJobRole({
        ...form,
        departments: form.departmentsText
          .split(",")
          .map((d) => d.trim())
          .filter(Boolean),
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3000);
      if (isNew && saved?.id) {
        navigate(`/jobs/${saved.id}`, { replace: true });
      }
    } catch (err) {
      setError(err?.message || "Failed to save job role.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex items-center justify-center text-sm text-[#71717A] gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Loading job description...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#71717A] hover:text-[#141416]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Job Roles</span>
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">
            {isNew ? "Create New Job Role" : `Edit JD: ${form.title || "Role"}`}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6E6E9] bg-white hover:bg-[#F4F4F5] text-sm font-medium text-[#141416]"
          >
            <Eye className="w-4 h-4" />
            <span>{preview ? "Edit" : "Preview"}</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#141416] hover:bg-[#27272A] disabled:opacity-50 text-white text-sm font-medium"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? "Saving..." : "Save Role"}</span>
          </button>
        </div>
      </div>

      {savedToast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Job description saved and synced to Supabase.</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {preview ? (
        <div className="rounded-2xl border border-[#E6E6E9] bg-[#FAFAFB] p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1 rounded-full bg-white border border-[#E5E5E7] text-xs font-medium">
              {form.department}
            </span>
            <span className="px-3 py-1 rounded-full bg-white border border-[#E5E5E7] text-xs text-[#52525B]">
              {form.type}
            </span>
            <span className="px-3 py-1 rounded-full bg-white border border-[#E5E5E7] text-xs text-[#52525B]">
              {form.location}
            </span>
          </div>
          <h2 className="text-3xl font-semibold tracking-tight text-[#141416]">{form.title}</h2>
          <p className="text-base text-[#52525B] leading-relaxed">{form.summary}</p>
          <div className="pt-4 border-t border-[#E6E6E9] space-y-2">
            <h3 className="text-lg font-medium text-[#141416]">About the Role</h3>
            <p className="text-sm text-[#52525B] leading-relaxed whitespace-pre-line">{form.about}</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-medium text-[#141416]">What You&apos;ll Own</h3>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#52525B]">
              {form.responsibilities.filter(Boolean).map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-medium text-[#141416]">What We&apos;re Looking For</h3>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#52525B]">
              {form.requirements.filter(Boolean).map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
          {form.nice_to_have.filter(Boolean).length > 0 && (
            <div className="space-y-2">
              <h3 className="text-lg font-medium text-[#141416]">Nice to Have</h3>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#52525B]">
                {form.nice_to_have.filter(Boolean).map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main JD Fields */}
          <div className="lg:col-span-8 space-y-6 rounded-2xl border border-[#E6E6E9] p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                  Role Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="e.g. Full-Stack Engineer (React + Node)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E6E9] text-sm text-[#141416] focus:outline-none focus:border-[#141416]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                  URL Slug *
                </label>
                <input
                  type="text"
                  required
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setForm((p) => ({ ...p, slug: slugify(e.target.value) }));
                  }}
                  placeholder="full-stack-engineer"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E6E9] text-sm font-mono text-[#141416] focus:outline-none focus:border-[#141416]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                  Focus Area Label
                </label>
                <input
                  type="text"
                  value={form.focus_area}
                  onChange={(e) => setForm((p) => ({ ...p, focus_area: e.target.value }))}
                  placeholder="React · TypeScript · Cloud"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E6E9] text-sm text-[#141416] focus:outline-none focus:border-[#141416]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                Short Summary (Header)
              </label>
              <textarea
                rows={3}
                value={form.summary}
                onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
                placeholder="One-paragraph pitch shown at the top of the role detail page..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E6E9] text-sm text-[#141416] focus:outline-none focus:border-[#141416]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                About the Role
              </label>
              <textarea
                rows={4}
                value={form.about}
                onChange={(e) => setForm((p) => ({ ...p, about: e.target.value }))}
                placeholder="Detailed overview of day-to-day scope, team collaboration, and impact..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E6E9] text-sm text-[#141416] focus:outline-none focus:border-[#141416]"
              />
            </div>

            <ListEditor
              label="Responsibilities (What You'll Own)"
              items={form.responsibilities}
              placeholder="Describe a core responsibility..."
              onChange={(responsibilities) => setForm((p) => ({ ...p, responsibilities }))}
            />

            <ListEditor
              label="Requirements (What We're Looking For)"
              items={form.requirements}
              placeholder="Describe a required skill or experience..."
              onChange={(requirements) => setForm((p) => ({ ...p, requirements }))}
            />

            <ListEditor
              label="Nice to Have"
              items={form.nice_to_have}
              placeholder="Optional bonus experience..."
              onChange={(nice_to_have) => setForm((p) => ({ ...p, nice_to_have }))}
            />
          </div>

          {/* Right Settings Sidebar */}
          <div className="lg:col-span-4 space-y-5 rounded-2xl border border-[#E6E6E9] bg-[#FAFAFB] p-5">
            <h2 className="text-sm font-semibold text-[#141416]">Publishing &amp; Metadata</h2>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#52525B]">Visibility Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416]"
              >
                <option value="open">Open (Live on Careers)</option>
                <option value="paused">Paused (Visible, Apply Disabled)</option>
                <option value="draft">Draft (Hidden)</option>
                <option value="closed">Closed (Hidden)</option>
              </select>
            </div>

            <div className="flex items-center justify-between py-2 border-y border-[#E6E6E9]">
              <div>
                <p className="text-xs font-medium text-[#141416]">Accepting Applications</p>
                <p className="text-[11px] text-[#71717A]">Controls the Apply button</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={form.accepting_applications}
                onClick={() =>
                  setForm((p) => ({ ...p, accepting_applications: !p.accepting_applications }))
                }
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  form.accepting_applications ? "bg-emerald-500" : "bg-zinc-300"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    form.accepting_applications ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#52525B]">Department Label</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                placeholder="Engineering / Marketing & Operations"
                className="w-full px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#52525B]">
                Filter Tags (comma-separated)
              </label>
              <input
                type="text"
                value={form.departmentsText}
                onChange={(e) => setForm((p) => ({ ...p, departmentsText: e.target.value }))}
                placeholder="Engineering, Marketing, Operations"
                className="w-full px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#52525B]">Type</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416]"
                >
                  <option value="Full-Time">Full-Time</option>
                  <option value="Part-Time">Part-Time</option>
                  <option value="Contract">Contract</option>
                  <option value="Internship">Internship</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#52525B]">Sort Order</label>
                <input
                  type="number"
                  value={form.sort_order}
                  onChange={(e) => setForm((p) => ({ ...p, sort_order: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#52525B]">Location</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="Remote / Kolkata, India"
                className="w-full px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#52525B] cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_remote}
                onChange={(e) => setForm((p) => ({ ...p, is_remote: e.target.checked }))}
                className="rounded border-[#D4D4D8]"
              />
              <span>Show under &quot;Remote&quot; filter pill</span>
            </label>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#52525B]">Compensation</label>
              <input
                type="text"
                value={form.compensation}
                onChange={(e) => setForm((p) => ({ ...p, compensation: e.target.value }))}
                placeholder="Fixed Base + Performance Incentives"
                className="w-full px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416]"
              />
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

