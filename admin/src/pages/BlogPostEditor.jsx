import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import DOMPurify from "dompurify";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import BlogEditor from "../components/BlogEditor";
import {
  estimateReadTime,
  getBlogPost,
  slugify,
  uploadBlogImage,
  upsertBlogPost,
} from "../lib/adminApi";
import { MAIN_SITE_URL } from "../lib/supabaseClient";

const CATEGORIES = [
  "CRM & Systems",
  "Web Development",
  "AI Automation",
  "Shopify & E-Commerce",
  "Engineering",
];

const INITIAL_POST = {
  title: "",
  slug: "",
  excerpt: "",
  category: "AI Automation",
  primary_keyword: "",
  search_intent: "",
  meta_title: "",
  meta_description: "",
  cover_image_url: "",
  content_html: "",
  faqs: [],
  external_resources: [],
  service_link: "",
  service_name: "",
  case_study_link: "",
  case_study_name: "",
  cta: { badge: "", headline: "", subtext: "", serviceVal: "", buttonText: "" },
  author_name: "Achaia Labs Engineering Team",
  author_role: "Product Engineering & Systems Architecture",
  read_time: "",
  publish_date: new Date().toISOString().slice(0, 10),
  status: "draft",
};

function sectionsToHtml(sections) {
  if (!Array.isArray(sections) || sections.length === 0) return "";
  return sections
    .map((sec) => `<h2>${sec.h2 || ""}</h2>\n${sec.content || ""}`)
    .join("\n\n");
}

export default function BlogPostEditor() {
  const { id } = useParams();
  const isNew = !id || id === "new";
  const navigate = useNavigate();
  const coverInputRef = useRef(null);

  const [form, setForm] = useState(INITIAL_POST);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [sideTab, setSideTab] = useState("publish"); // publish | seo | extras
  const [preview, setPreview] = useState(false);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (isNew) return;
    let active = true;
    getBlogPost(id)
      .then((post) => {
        if (!active) return;
        const mergedHtml =
          post.content_html && post.content_html.trim()
            ? post.content_html
            : sectionsToHtml(post.sections);

        setForm({
          id: post.id,
          title: post.title || "",
          slug: post.slug || "",
          excerpt: post.excerpt || "",
          category: post.category || "Web Development",
          primary_keyword: post.primary_keyword || "",
          search_intent: post.search_intent || "",
          meta_title: post.meta_title || "",
          meta_description: post.meta_description || "",
          cover_image_url: post.cover_image_url || "",
          content_html: mergedHtml,
          faqs: Array.isArray(post.faqs) ? post.faqs : [],
          external_resources: Array.isArray(post.external_resources)
            ? post.external_resources
            : [],
          service_link: post.service_link || "",
          service_name: post.service_name || "",
          case_study_link: post.case_study_link || "",
          case_study_name: post.case_study_name || "",
          cta: post.cta || {
            badge: "",
            headline: "",
            subtext: "",
            serviceVal: "",
            buttonText: "",
          },
          author_name: post.author_name || "Achaia Labs Engineering Team",
          author_role:
            post.author_role || "Product Engineering & Systems Architecture",
          read_time: post.read_time || "",
          publish_date: post.publish_date || new Date().toISOString().slice(0, 10),
          status: post.status || "draft",
        });
      })
      .catch((err) => {
        if (active) setError(err?.message || "Failed to load article.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, isNew]);

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverUploading(true);
    setError("");
    try {
      const { publicUrl } = await uploadBlogImage(file, "covers");
      setForm((p) => ({ ...p, cover_image_url: publicUrl }));
    } catch (err) {
      setError(err?.message || "Cover upload failed.");
    } finally {
      setCoverUploading(false);
      if (coverInputRef.current) coverInputRef.current.value = "";
    }
  };

  const handleSave = async (overrideStatus) => {
    if (!form.title.trim()) {
      setError("Article title is required.");
      return;
    }
    const statusToSave = overrideStatus || form.status;
    setSaving(true);
    setError("");
    setSavedMsg("");

    try {
      const saved = await upsertBlogPost({
        ...form,
        status: statusToSave,
        sections: [], // Unified into content_html once edited in TipTap
        read_time: form.read_time || estimateReadTime(form.content_html),
      });
      setForm((p) => ({ ...p, id: saved.id, slug: saved.slug, status: saved.status }));
      setSavedMsg(
        statusToSave === "published"
          ? "Article published live to Supabase."
          : "Draft saved to Supabase."
      );
      setTimeout(() => setSavedMsg(""), 3500);
      if (isNew && saved?.id) {
        navigate(`/blogs/${saved.id}`, { replace: true });
      }
    } catch (err) {
      setError(err?.message || "Failed to save article.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex items-center justify-center text-sm text-[#71717A] gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Loading article editor...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Sticky Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EFEFF2]">
        <div className="space-y-1 min-w-0">
          <Link
            to="/blogs"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#71717A] hover:text-[#141416]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Blog Posts</span>
          </Link>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#141416] truncate">
            {isNew ? "Write New Article" : form.title || "Edit Article"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isNew && form.status === "published" && form.slug && (
            <a
              href={`${MAIN_SITE_URL}/blog/${form.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white hover:bg-[#F4F4F5] text-xs font-medium text-[#141416]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Live</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => setPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6E6E9] bg-white hover:bg-[#F4F4F5] text-xs font-medium text-[#141416]"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{preview ? "Back to Editor" : "Preview"}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave("draft")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6E6E9] bg-white hover:bg-[#F4F4F5] text-xs font-medium text-[#141416] disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave("published")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#141416] hover:bg-[#27272A] text-white text-xs font-medium disabled:opacity-50"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{form.status === "published" ? "Update Live" : "Publish"}</span>
          </button>
        </div>
      </div>

      {savedMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Main Writing Column */}
        <div className="xl:col-span-8 space-y-4">
          {preview ? (
            <div className="rounded-2xl bg-[#111111] border border-[#26262A] p-6 sm:p-10 text-[#F5F5F3] space-y-6">
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                <span className="px-3 py-1 rounded-full bg-[#1C1C22] border border-[#2E2E36] text-[#315EFB]">
                  {form.category}
                </span>
                <span className="text-[#8E8E93]">
                  {form.publish_date} · {form.read_time || estimateReadTime(form.content_html)}
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-tight">
                {form.title || "Untitled Article"}
              </h1>
              {form.excerpt && (
                <p className="text-base text-[#A6A6A6] border-l-2 border-[#315EFB] pl-4">
                  {form.excerpt}
                </p>
              )}
              {form.cover_image_url && (
                <img
                  src={form.cover_image_url}
                  alt={form.title}
                  className="w-full rounded-2xl border border-[#2A2A32] object-cover max-h-[420px]"
                />
              )}
              <div
                className="blog-preview-dark"
                dangerouslySetInnerHTML={{
                  __html: DOMPurify.sanitize(form.content_html || "<p>Nothing written yet.</p>"),
                }}
              />
            </div>
          ) : (
            <>
              <input
                type="text"
                value={form.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setForm((p) => ({
                    ...p,
                    title,
                    ...(slugTouched ? {} : { slug: slugify(title) }),
                  }));
                }}
                placeholder="Article Headline..."
                className="w-full px-4 py-3 rounded-2xl border border-[#E6E6E9] bg-white text-xl sm:text-2xl font-semibold tracking-tight text-[#141416] placeholder-[#A1A1AA] focus:outline-none focus:border-[#141416]"
              />

              <textarea
                rows={2}
                value={form.excerpt}
                onChange={(e) => setForm((p) => ({ ...p, excerpt: e.target.value }))}
                placeholder="Short excerpt / hook shown on blog cards and article intro..."
                className="w-full px-4 py-2.5 rounded-2xl border border-[#E6E6E9] bg-white text-sm text-[#3F3F46] placeholder-[#A1A1AA] focus:outline-none focus:border-[#141416]"
              />

              <BlogEditor
                value={form.content_html}
                onChange={(html) => setForm((p) => ({ ...p, content_html: html }))}
                onUploadError={(msg) => setError(msg)}
              />
            </>
          )}
        </div>

        {/* Right Inspector Sidebar */}
        <aside className="xl:col-span-4 rounded-2xl border border-[#E6E6E9] bg-[#FAFAFB] overflow-hidden sticky top-4">
          <div className="grid grid-cols-3 border-b border-[#E6E6E9] text-xs font-medium">
            {[
              { id: "publish", label: "Publish" },
              { id: "seo", label: "SEO & Meta" },
              { id: "extras", label: "FAQs & CTA" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSideTab(t.id)}
                className={`py-3 border-b-2 transition-colors ${
                  sideTab === t.id
                    ? "border-[#141416] text-[#141416] bg-white"
                    : "border-transparent text-[#71717A] hover:text-[#141416]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-4 space-y-4 max-h-[calc(100vh-140px)] overflow-y-auto">
            {sideTab === "publish" && (
              <>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#52525B]">URL Slug</label>
                  <input
                    type="text"
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setForm((p) => ({ ...p, slug: slugify(e.target.value) }));
                    }}
                    placeholder="my-blog-post"
                    className="w-full px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-xs font-mono text-[#141416]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#52525B]">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416]"
                  >
                    <option value="draft">Draft (Hidden)</option>
                    <option value="published">Published (Live)</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#52525B]">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Cover Image Upload */}
                <div className="space-y-2 pt-2 border-t border-[#E6E6E9]">
                  <label className="text-xs font-medium text-[#52525B] block">Cover Image</label>
                  {form.cover_image_url ? (
                    <div className="relative rounded-xl overflow-hidden border border-[#E6E6E9] bg-white">
                      <img
                        src={form.cover_image_url}
                        alt="Cover preview"
                        className="w-full h-36 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, cover_image_url: "" }))}
                        aria-label="Remove cover image"
                        className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 text-white hover:bg-rose-600 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : null}
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={handleCoverUpload}
                  />
                  <button
                    type="button"
                    disabled={coverUploading}
                    onClick={() => coverInputRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-dashed border-[#C4C4CC] bg-white hover:border-[#141416] text-xs font-medium text-[#141416]"
                  >
                    {coverUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" />
                    )}
                    <span>{coverUploading ? "Uploading cover..." : "Upload Cover Image"}</span>
                  </button>
                  <input
                    type="url"
                    value={form.cover_image_url}
                    onChange={(e) => setForm((p) => ({ ...p, cover_image_url: e.target.value }))}
                    placeholder="Or paste image URL..."
                    className="w-full px-3 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs text-[#141416]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E6E6E9]">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[#52525B]">Publish Date</label>
                    <input
                      type="date"
                      value={form.publish_date}
                      onChange={(e) => setForm((p) => ({ ...p, publish_date: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[#52525B]">Read Time</label>
                    <input
                      type="text"
                      value={form.read_time}
                      onChange={(e) => setForm((p) => ({ ...p, read_time: e.target.value }))}
                      placeholder={estimateReadTime(form.content_html)}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[#E6E6E9]">
                  <label className="text-xs font-medium text-[#52525B]">Author Name</label>
                  <input
                    type="text"
                    value={form.author_name}
                    onChange={(e) => setForm((p) => ({ ...p, author_name: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={form.author_role}
                    onChange={(e) => setForm((p) => ({ ...p, author_role: e.target.value }))}
                    placeholder="Author subtitle"
                    className="w-full px-3 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs"
                  />
                </div>
              </>
            )}

            {sideTab === "seo" && (
              <>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#52525B]">Primary Keyword</label>
                  <input
                    type="text"
                    value={form.primary_keyword}
                    onChange={(e) => setForm((p) => ({ ...p, primary_keyword: e.target.value }))}
                    placeholder="AI automation agency"
                    className="w-full px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#52525B]">Meta Title</label>
                  <input
                    type="text"
                    value={form.meta_title}
                    onChange={(e) => setForm((p) => ({ ...p, meta_title: e.target.value }))}
                    placeholder={form.title || "SEO title tag"}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#52525B]">Meta Description</label>
                  <textarea
                    rows={3}
                    value={form.meta_description}
                    onChange={(e) => setForm((p) => ({ ...p, meta_description: e.target.value }))}
                    placeholder={form.excerpt || "150–160 char search snippet..."}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-xs"
                  />
                </div>
                <div className="space-y-1.5 pt-2 border-t border-[#E6E6E9]">
                  <label className="text-xs font-medium text-[#52525B]">Related Service Link</label>
                  <input
                    type="text"
                    value={form.service_name}
                    onChange={(e) => setForm((p) => ({ ...p, service_name: e.target.value }))}
                    placeholder="AI & Workflow Automation"
                    className="w-full px-3 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={form.service_link}
                    onChange={(e) => setForm((p) => ({ ...p, service_link: e.target.value }))}
                    placeholder="/services/ai-automation"
                    className="w-full px-3 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs font-mono"
                  />
                </div>
                <div className="space-y-1.5 pt-2 border-t border-[#E6E6E9]">
                  <label className="text-xs font-medium text-[#52525B]">Related Case Study</label>
                  <input
                    type="text"
                    value={form.case_study_name}
                    onChange={(e) => setForm((p) => ({ ...p, case_study_name: e.target.value }))}
                    placeholder="Helios AI Platform"
                    className="w-full px-3 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={form.case_study_link}
                    onChange={(e) => setForm((p) => ({ ...p, case_study_link: e.target.value }))}
                    placeholder="/work/helios"
                    className="w-full px-3 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs font-mono"
                  />
                </div>
              </>
            )}

            {sideTab === "extras" && (
              <>
                {/* FAQs Builder */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                      FAQs
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          faqs: [...p.faqs, { question: "", answer: "" }],
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#315EFB]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add FAQ</span>
                    </button>
                  </div>
                  {form.faqs.map((faq, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-white border border-[#E6E6E9] space-y-1.5"
                    >
                      <div className="flex items-start gap-1.5">
                        <input
                          type="text"
                          value={faq.question}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              faqs: p.faqs.map((f, i) =>
                                i === idx ? { ...f, question: e.target.value } : f
                              ),
                            }))
                          }
                          placeholder="Question..."
                          className="flex-1 px-2 py-1 rounded-lg border border-[#E6E6E9] text-xs font-medium"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              faqs: p.faqs.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Remove FAQ"
                          className="p-1 text-[#A1A1AA] hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={faq.answer}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            faqs: p.faqs.map((f, i) =>
                              i === idx ? { ...f, answer: e.target.value } : f
                            ),
                          }))
                        }
                        placeholder="Answer..."
                        className="w-full px-2 py-1 rounded-lg border border-[#E6E6E9] text-xs"
                      />
                    </div>
                  ))}
                </div>

                {/* Inline CTA Card */}
                <div className="space-y-2 pt-3 border-t border-[#E6E6E9]">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#52525B] block">
                    In-Article Lead CTA
                  </label>
                  <input
                    type="text"
                    value={form.cta?.badge || ""}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, cta: { ...p.cta, badge: e.target.value } }))
                    }
                    placeholder="Badge label"
                    className="w-full px-2.5 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={form.cta?.headline || ""}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, cta: { ...p.cta, headline: e.target.value } }))
                    }
                    placeholder="CTA headline"
                    className="w-full px-2.5 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs"
                  />
                  <textarea
                    rows={2}
                    value={form.cta?.subtext || ""}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, cta: { ...p.cta, subtext: e.target.value } }))
                    }
                    placeholder="Supporting sentence..."
                    className="w-full px-2.5 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={form.cta?.buttonText || ""}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, cta: { ...p.cta, buttonText: e.target.value } }))
                    }
                    placeholder="Button text"
                    className="w-full px-2.5 py-1.5 rounded-xl border border-[#E6E6E9] bg-white text-xs"
                  />
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

