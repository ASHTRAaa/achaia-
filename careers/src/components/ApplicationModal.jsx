import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Link as LinkIcon,
  Plus,
  Send,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useRoles } from "../context/RolesContext";
import { supabase, CV_BUCKET, APPLICATIONS_TABLE } from "../lib/supabaseClient";

const MAX_CV_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ACCEPTED_CV_EXTENSIONS = [".pdf", ".doc", ".docx"];

const INITIAL_FORM = {
  name: "",
  email: "",
  contact: "",
  portfolio: "",
  whyHire: "",
  linkedin: "",
  instagram: "",
};

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function sanitizeFileName(name) {
  return name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
}

function getCvMimeType(file) {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".doc")) return "application/msword";
  if (lower.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  return "application/octet-stream";
}

export default function ApplicationModal({ isOpen, initialRoleSlug, onClose }) {
  const { roles } = useRoles();
  const applicableRoles = roles.filter((r) => r.acceptingApplications !== false && r.status !== "paused");
  const dialogRef = useRef(null);
  const fileInputRef = useRef(null);
  const titleId = useId();
  const cvErrorId = useId();

  const [overrideSlug, setOverrideSlug] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [otherSocials, setOtherSocials] = useState([""]);
  const [cvFile, setCvFile] = useState(null);
  const [cvError, setCvError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | submitting | success | error
  const [statusMessage, setStatusMessage] = useState("");

  const selectedSlug = overrideSlug ?? initialRoleSlug ?? applicableRoles[0]?.slug ?? "";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Fallback light-dismiss for browsers without native closedby="any" (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  const selectedRole =
    applicableRoles.find((r) => r.slug === selectedSlug) || applicableRoles[0] || roles[0];

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleOtherSocialChange = (index, value) => {
    setOtherSocials((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  };

  const addOtherSocialField = () => {
    if (otherSocials.length < 5) {
      setOtherSocials((prev) => [...prev, ""]);
    }
  };

  const removeOtherSocialField = (index) => {
    setOtherSocials((prev) =>
      prev.length === 1 ? [""] : prev.filter((_, idx) => idx !== index)
    );
  };

  const validateAndSetCv = (file) => {
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    const validExt = ACCEPTED_CV_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!validExt) {
      setCvError("Please upload a PDF, DOC, or DOCX file.");
      setCvFile(null);
      return;
    }
    if (file.size > MAX_CV_SIZE_BYTES) {
      setCvError("CV file size must be 5 MB or smaller.");
      setCvFile(null);
      return;
    }
    setCvError("");
    setCvFile(file);
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    validateAndSetCv(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    validateAndSetCv(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!cvFile) {
      setCvError("Please upload your CV / Resume before submitting.");
      fileInputRef.current?.focus();
      return;
    }

    setStatus("submitting");
    setStatusMessage("");

    const filteredSocials = otherSocials
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      if (!supabase) {
        throw new Error("Applications are temporarily unavailable. Please try again later.");
      }

      const cvPath = `${selectedRole.slug}/${Date.now()}-${crypto.randomUUID()}-${sanitizeFileName(
        cvFile.name
      )}`;

      const { error: uploadError } = await supabase.storage
        .from(CV_BUCKET)
        .upload(cvPath, cvFile, {
          contentType: getCvMimeType(cvFile),
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { error: insertError } = await supabase.from(APPLICATIONS_TABLE).insert({
        role_slug: selectedRole.slug,
        role_title: selectedRole.title,
        department: selectedRole.department,
        name: form.name.trim(),
        email: form.email.trim(),
        contact: form.contact.trim(),
        portfolio: form.portfolio.trim() || null,
        linkedin: form.linkedin.trim() || null,
        instagram: form.instagram.trim() || null,
        other_socials: filteredSocials,
        why_hire: form.whyHire.trim(),
        cv_file_path: cvPath,
        cv_file_name: cvFile.name,
        cv_file_size: cvFile.size,
      });

      if (insertError) throw insertError;

      setStatus("success");
      setStatusMessage(
        `Your application for ${selectedRole.title} has been submitted.`
      );
    } catch {
      setStatus("error");
      setStatusMessage(
        "We could not submit your application right now. You can send your application directly via email below."
      );
    }
  };

  const resetForm = () => {
    setForm(INITIAL_FORM);
    setOtherSocials([""]);
    setCvFile(null);
    setCvError("");
    setStatus("idle");
    setStatusMessage("");
  };

  const handleDialogClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = "";
    }
    setOverrideSlug(null);
    setStatus("idle");
    setStatusMessage("");
    onClose();
  };

  const buildMailtoHref = () => {
    const subject = encodeURIComponent(
      `Application: ${selectedRole.title} — ${form.name || "Candidate"}`
    );
    const socials = otherSocials.map((s) => s.trim()).filter(Boolean).join(", ");
    const body = encodeURIComponent(
      [
        `Role: ${selectedRole.title} (${selectedRole.department})`,
        `Name: ${form.name}`,
        `Email: ${form.email}`,
        `Contact: ${form.contact}`,
        `Portfolio Link: ${form.portfolio || "N/A"}`,
        `LinkedIn: ${form.linkedin || "N/A"}`,
        `Instagram: ${form.instagram || "N/A"}`,
        `Other Links: ${socials || "N/A"}`,
        `CV File Selected: ${cvFile ? `${cvFile.name} (${formatFileSize(cvFile.size)}) — please attach this file before sending.` : "Not attached"}`,
        "",
        "Why we should hire you:",
        form.whyHire,
      ].join("\n")
    );
    return `mailto:contact@achaialabs.tech?subject=${subject}&body=${body}`;
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      onClose={handleDialogClose}
      className="career-dialog overflow-y-auto"
    >
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 bg-white/95 backdrop-blur-sm border-b border-[#EFEFEF] px-6 sm:px-8 py-5">
        <div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F4F4F5] text-[#555555] border border-[#E5E5E7] mb-2">
            {selectedRole.department} · {selectedRole.type}
          </span>
          <h1
            id={titleId}
            className="text-xl sm:text-2xl font-semibold tracking-tight text-[#111111]"
          >
            Apply for {selectedRole.title}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close application form"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#E5E5E7] text-[#555555] hover:text-[#111111] hover:border-[#111111] transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-6 sm:p-8">
        <div role="status" aria-live="polite" className="visually-hidden">
          {statusMessage}
        </div>

        {status === "success" ? (
          <div className="py-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h2 className="text-2xl font-semibold text-[#111111]">
              Application Received
            </h2>
            <p className="text-sm sm:text-base text-[#555555] max-w-md mx-auto leading-relaxed">
              Thanks, <span className="font-medium text-[#111111]">{form.name}</span>. Our team has received your application for{" "}
              <span className="font-medium text-[#111111]">{selectedRole.title}</span> and will reach out to{" "}
              <span className="font-medium text-[#111111]">{form.email}</span> if there is a strong fit.
            </p>
            <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  dialogRef.current?.close();
                }}
                className="px-6 py-2.5 rounded-full bg-[#111111] text-white text-sm font-medium hover:bg-[#2A2A2A] transition-colors cursor-pointer"
              >
                Back to Open Roles
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="px-6 py-2.5 rounded-full border border-[#E2E2E5] text-sm font-medium text-[#111111] hover:border-[#111111] transition-colors cursor-pointer"
              >
                Apply for Another Role
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Role Selector */}
            <div className="space-y-1.5">
              <label
                htmlFor="apply-role"
                className="block text-xs font-semibold uppercase tracking-wider text-[#555555]"
              >
                Position <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <select
                id="apply-role"
                name="role"
                value={selectedSlug}
                onChange={(e) => setOverrideSlug(e.target.value)}
                required
                className="career-field-control w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4D8] bg-white text-[#111111]"
              >
                {applicableRoles.map((r) => (
                  <option key={r.slug} value={r.slug}>
                    {r.title} — {r.department} ({r.location})
                  </option>
                ))}
              </select>
            </div>

            {/* Name + Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="apply-name"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#555555]"
                >
                  Full Name <span aria-hidden="true" className="text-red-600">*</span>
                </label>
                <input
                  id="apply-name"
                  name="name"
                  type="text"
                  required
                  autoFocus
                  autoComplete="name"
                  enterKeyHint="next"
                  value={form.name}
                  onChange={handleFieldChange}
                  placeholder="e.g. Ananya Sharma"
                  className="career-field-control w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4D8] bg-white text-[#111111] placeholder:text-[#9CA3AF]"
                />
                <span className="career-field-error items-center gap-1.5 text-xs text-red-600 pt-0.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Please enter your full name.
                </span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="apply-email"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#555555]"
                >
                  Email Address <span aria-hidden="true" className="text-red-600">*</span>
                </label>
                <input
                  id="apply-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  value={form.email}
                  onChange={handleFieldChange}
                  placeholder="you@example.com"
                  className="career-field-control w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4D8] bg-white text-[#111111] placeholder:text-[#9CA3AF]"
                />
                <span className="career-field-error items-center gap-1.5 text-xs text-red-600 pt-0.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Enter a valid email address (e.g. you@example.com).
                </span>
              </div>
            </div>

            {/* Contact + Portfolio */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="apply-contact"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#555555]"
                >
                  Contact Number <span aria-hidden="true" className="text-red-600">*</span>
                </label>
                <input
                  id="apply-contact"
                  name="contact"
                  type="tel"
                  required
                  inputMode="tel"
                  autoComplete="tel"
                  enterKeyHint="next"
                  value={form.contact}
                  onChange={handleFieldChange}
                  placeholder="+91 98765 43210"
                  className="career-field-control w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4D8] bg-white text-[#111111] placeholder:text-[#9CA3AF]"
                />
                <span className="career-field-error items-center gap-1.5 text-xs text-red-600 pt-0.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Please provide a reachable phone or WhatsApp number.
                </span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="apply-portfolio"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#555555]"
                >
                  Portfolio / Case Studies Link
                </label>
                <input
                  id="apply-portfolio"
                  name="portfolio"
                  type="url"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  value={form.portfolio}
                  onChange={handleFieldChange}
                  placeholder="https://notion.site/... or Drive / website"
                  className="career-field-control w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4D8] bg-white text-[#111111] placeholder:text-[#9CA3AF]"
                />
                <span className="career-field-error items-center gap-1.5 text-xs text-red-600 pt-0.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Enter a full URL starting with https:// or http://.
                </span>
              </div>
            </div>

            {/* Why should we hire you */}
            <div className="space-y-1.5">
              <label
                htmlFor="apply-why-hire"
                className="block text-xs font-semibold uppercase tracking-wider text-[#555555]"
              >
                Why should we hire you? <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <textarea
                id="apply-why-hire"
                name="whyHire"
                required
                rows={4}
                minLength={20}
                value={form.whyHire}
                onChange={handleFieldChange}
                placeholder="Share measurable wins—deals closed, outbound pipelines built, campaigns scaled, or content that drove real traction..."
                className="career-field-control w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4D8] bg-white text-[#111111] placeholder:text-[#9CA3AF] resize-y"
              />
              <span className="career-field-error items-center gap-1.5 text-xs text-red-600 pt-0.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Please share a brief pitch (at least 20 characters).
              </span>
            </div>

            {/* Upload CV Section */}
            <div className="space-y-1.5">
              <label
                htmlFor="apply-cv"
                className="block text-xs font-semibold uppercase tracking-wider text-[#555555]"
              >
                Upload CV / Resume <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-xl border border-dashed transition-colors p-4 ${
                  isDragging
                    ? "border-[#111111] bg-[#F7F7F8]"
                    : cvError
                    ? "border-red-500 bg-red-50/40"
                    : "border-[#D4D4D8] bg-[#FAFAFB] hover:border-[#A1A1AA]"
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="apply-cv"
                  name="cv"
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  aria-describedby={cvError ? cvErrorId : undefined}
                  onChange={handleFileInputChange}
                  className="visually-hidden"
                />

                {cvFile ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-white border border-[#E5E5E7] flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-[#111111]" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#111111] truncate">
                          {cvFile.name}
                        </p>
                        <p className="text-xs text-[#666666]">
                          {formatFileSize(cvFile.size)} · Ready to attach
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-full border border-[#E2E2E5] bg-white text-xs font-medium text-[#111111] hover:border-[#111111] transition-colors cursor-pointer"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCvFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        aria-label="Remove uploaded CV"
                        className="p-1.5 rounded-full text-[#666666] hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-white border border-[#E5E5E7] flex items-center justify-center shrink-0">
                        <Upload className="w-4 h-4 text-[#111111]" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#111111]">
                          Drag & drop your CV here, or browse
                        </p>
                        <p className="text-xs text-[#666666]">
                          PDF, DOC, or DOCX up to 5 MB
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 rounded-full bg-white border border-[#D4D4D8] text-xs font-medium text-[#111111] hover:border-[#111111] transition-colors shrink-0 cursor-pointer"
                    >
                      Choose File
                    </button>
                  </div>
                )}
              </div>
              {cvError && (
                <p
                  id={cvErrorId}
                  className="flex items-center gap-1.5 text-xs text-red-600 pt-0.5"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {cvError}
                </p>
              )}
            </div>

            {/* Social Handles Section */}
            <fieldset className="space-y-3 pt-1">
              <legend className="text-xs font-semibold uppercase tracking-wider text-[#555555]">
                Social Handles & Work Profiles
              </legend>
              <p className="text-xs text-[#666666]">
                Share your LinkedIn, Instagram, X, Behance, YouTube, or any profile that best represents your work.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label
                    htmlFor="apply-linkedin"
                    className="block text-xs font-medium text-[#444444]"
                  >
                    LinkedIn Profile
                  </label>
                  <input
                    id="apply-linkedin"
                    name="linkedin"
                    type="url"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={form.linkedin}
                    onChange={handleFieldChange}
                    placeholder="https://linkedin.com/in/username"
                    className="career-field-control w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4D8] bg-white text-[#111111] placeholder:text-[#9CA3AF]"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="apply-instagram"
                    className="block text-xs font-medium text-[#444444]"
                  >
                    Instagram Handle / URL
                  </label>
                  <input
                    id="apply-instagram"
                    name="instagram"
                    type="text"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={form.instagram}
                    onChange={handleFieldChange}
                    placeholder="@handle or https://instagram.com/..."
                    className="career-field-control w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4D8] bg-white text-[#111111] placeholder:text-[#9CA3AF]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#444444]">
                    Other Social / Work Links (X, YouTube, Behance, etc.)
                  </span>
                  {otherSocials.length < 5 && (
                    <button
                      type="button"
                      onClick={addOtherSocialField}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#111111] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add link
                    </button>
                  )}
                </div>

                {otherSocials.map((linkVal, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <LinkIcon
                        className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        aria-label={`Additional social or work link ${idx + 1}`}
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        value={linkVal}
                        onChange={(e) => handleOtherSocialChange(idx, e.target.value)}
                        placeholder="https://x.com/handle, YouTube channel, or work link"
                        className="career-field-control w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#D4D4D8] bg-white text-[#111111] placeholder:text-[#9CA3AF]"
                      />
                    </div>
                    {otherSocials.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeOtherSocialField(idx)}
                        aria-label={`Remove link ${idx + 1}`}
                        className="p-2 rounded-lg border border-[#E5E5E7] text-[#666666] hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </fieldset>

            {status === "error" && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs sm:text-sm text-red-800 space-y-2">
                <p>{statusMessage}</p>
                <a
                  href={buildMailtoHref()}
                  className="inline-flex items-center gap-1.5 font-semibold text-red-900 underline underline-offset-4"
                >
                  Send via Email App (contact@achaialabs.tech)
                </a>
              </div>
            )}

            {/* Submit Actions */}
            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#EFEFEF]">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="px-5 py-2.5 rounded-full border border-[#E2E2E5] text-sm font-medium text-[#555555] hover:text-[#111111] hover:border-[#111111] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={status === "submitting"}
                className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-[#111111] text-white text-sm font-medium hover:bg-[#2A2A2A] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {status === "submitting" ? (
                  <>
                    <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    <span>Submitting Application...</span>
                  </>
                ) : (
                  <>
                    <span>Submit Application</span>
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
