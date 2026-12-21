import {
  ADMIN_USERS_TABLE,
  APPLICATIONS_TABLE,
  BLOG_IMAGES_BUCKET,
  BLOG_POSTS_TABLE,
  CV_BUCKET,
  JOB_ROLES_TABLE,
  supabase,
} from "./supabaseClient";

function requireClient() {
  if (!supabase) {
    throw new Error(
      "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in admin/.env."
    );
  }
  return supabase;
}

export function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function estimateReadTime(html) {
  const plain = String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = plain ? plain.split(" ").length : 0;
  const mins = Math.max(1, Math.round(words / 220));
  return `${mins} min read`;
}

/**
 * Ensures H2 headings inside TipTap HTML carry deterministic id attributes
 * and extracts a clean Table of Contents array.
 */
export function extractTocAndInjectIds(html) {
  if (typeof DOMParser === "undefined" || !html) {
    return { html: html || "", toc: [] };
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const toc = [];
  const usedIds = new Set();

  doc.querySelectorAll("h2").forEach((heading, idx) => {
    const label = heading.textContent?.trim();
    if (!label) return;
    let baseId = slugify(label) || `section-${idx + 1}`;
    let id = baseId;
    let counter = 2;
    while (usedIds.has(id)) {
      id = `${baseId}-${counter++}`;
    }
    usedIds.add(id);
    heading.setAttribute("id", id);
    toc.push({ id, label });
  });

  return { html: doc.body.innerHTML, toc };
}

export function sanitizeImageFileName(name) {
  const cleaned = String(name || "image")
    .toLowerCase()
    .replace(/[^a-z0-9.-]/g, "-")
    .replace(/-+/g, "-");
  return cleaned.slice(0, 80);
}

// ---------------------------------------------------------------------
// Admin Allowlist Check
// ---------------------------------------------------------------------
export async function fetchAdminProfile(email) {
  const client = requireClient();
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return null;

  const { data, error } = await client
    .from(ADMIN_USERS_TABLE)
    .select("email, full_name, role")
    .ilike("email", normalized)
    .maybeSingle();

  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------
// Job Roles CRUD
// ---------------------------------------------------------------------
export async function listJobRoles() {
  const client = requireClient();
  const { data, error } = await client
    .from(JOB_ROLES_TABLE)
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getJobRole(id) {
  const client = requireClient();
  const { data, error } = await client
    .from(JOB_ROLES_TABLE)
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;
  return data;
}

export async function upsertJobRole(payload) {
  const client = requireClient();
  const record = {
    slug: slugify(payload.slug || payload.title),
    title: payload.title.trim(),
    department: payload.department?.trim() || "Engineering",
    departments: Array.isArray(payload.departments)
      ? payload.departments.map((d) => d.trim()).filter(Boolean)
      : [],
    focus_area: payload.focus_area?.trim() || "",
    type: payload.type?.trim() || "Full-Time",
    location: payload.location?.trim() || "Remote",
    is_remote: Boolean(payload.is_remote),
    compensation: payload.compensation?.trim() || "",
    summary: payload.summary?.trim() || "",
    about: payload.about?.trim() || "",
    responsibilities: (payload.responsibilities || []).map((s) => s.trim()).filter(Boolean),
    requirements: (payload.requirements || []).map((s) => s.trim()).filter(Boolean),
    nice_to_have: (payload.nice_to_have || []).map((s) => s.trim()).filter(Boolean),
    status: payload.status || "draft",
    accepting_applications: Boolean(payload.accepting_applications),
    sort_order: Number.isFinite(Number(payload.sort_order)) ? Number(payload.sort_order) : 0,
  };

  if (payload.id) {
    const { data, error } = await client
      .from(JOB_ROLES_TABLE)
      .update(record)
      .eq("id", payload.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await client
    .from(JOB_ROLES_TABLE)
    .insert(record)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function patchJobRole(id, updates) {
  const client = requireClient();
  const { data, error } = await client
    .from(JOB_ROLES_TABLE)
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteJobRole(id) {
  const client = requireClient();
  const { error } = await client.from(JOB_ROLES_TABLE).delete().eq("id", id);
  if (error) throw error;
}

// ---------------------------------------------------------------------
// Job Applications Management
// ---------------------------------------------------------------------
export async function listApplications() {
  const client = requireClient();
  const { data, error } = await client
    .from(APPLICATIONS_TABLE)
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function updateApplicationStatus(id, status) {
  const client = requireClient();
  const { data, error } = await client
    .from(APPLICATIONS_TABLE)
    .update({ status })
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteApplication(id) {
  const client = requireClient();
  const { error } = await client.from(APPLICATIONS_TABLE).delete().eq("id", id);
  if (error) throw error;
}

export async function createSignedCvUrl(filePath, expiresInSec = 600) {
  const client = requireClient();
  const { data, error } = await client.storage
    .from(CV_BUCKET)
    .createSignedUrl(filePath, expiresInSec);

  if (error) throw error;
  return data.signedUrl;
}

// ---------------------------------------------------------------------
// Blog Posts CRUD
// ---------------------------------------------------------------------
export async function listBlogPosts() {
  const client = requireClient();
  const { data, error } = await client
    .from(BLOG_POSTS_TABLE)
    .select("*")
    .order("publish_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getBlogPost(id) {
  const client = requireClient();
  const { data, error } = await client
    .from(BLOG_POSTS_TABLE)
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;
  return data;
}

export async function upsertBlogPost(payload) {
  const client = requireClient();
  const { html, toc } = extractTocAndInjectIds(payload.content_html || "");
  const today = new Date().toISOString().slice(0, 10);

  const record = {
    slug: slugify(payload.slug || payload.title),
    title: payload.title.trim(),
    excerpt: payload.excerpt?.trim() || "",
    category: payload.category?.trim() || "Web Development",
    primary_keyword: payload.primary_keyword?.trim() || "",
    search_intent: payload.search_intent?.trim() || "",
    meta_title: payload.meta_title?.trim() || payload.title.trim(),
    meta_description: payload.meta_description?.trim() || payload.excerpt?.trim() || "",
    cover_image_url: payload.cover_image_url?.trim() || null,
    content_html: html,
    sections: Array.isArray(payload.sections) ? payload.sections : [],
    table_of_contents:
      toc.length > 0
        ? toc
        : Array.isArray(payload.table_of_contents)
        ? payload.table_of_contents
        : [],
    faqs: Array.isArray(payload.faqs)
      ? payload.faqs.filter((f) => f?.question?.trim() && f?.answer?.trim())
      : [],
    external_resources: Array.isArray(payload.external_resources)
      ? payload.external_resources.filter((r) => r?.title?.trim() && r?.url?.trim())
      : [],
    related_slugs: Array.isArray(payload.related_slugs)
      ? payload.related_slugs.map((s) => s.trim()).filter(Boolean)
      : [],
    service_link: payload.service_link?.trim() || "",
    service_name: payload.service_name?.trim() || "",
    case_study_link: payload.case_study_link?.trim() || "",
    case_study_name: payload.case_study_name?.trim() || "",
    cta: payload.cta && (payload.cta.headline || payload.cta.buttonText) ? payload.cta : null,
    author_name: payload.author_name?.trim() || "Achaia Labs Engineering Team",
    author_role:
      payload.author_role?.trim() || "Product Engineering & Systems Architecture",
    read_time: payload.read_time?.trim() || estimateReadTime(html),
    publish_date: payload.publish_date || today,
    modified_date: today,
    status: payload.status || "draft",
  };

  if (payload.id) {
    const { data, error } = await client
      .from(BLOG_POSTS_TABLE)
      .update(record)
      .eq("id", payload.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await client
    .from(BLOG_POSTS_TABLE)
    .insert(record)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function patchBlogPost(id, updates) {
  const client = requireClient();
  const { data, error } = await client
    .from(BLOG_POSTS_TABLE)
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteBlogPost(id) {
  const client = requireClient();
  const { error } = await client.from(BLOG_POSTS_TABLE).delete().eq("id", id);
  if (error) throw error;
}

// ---------------------------------------------------------------------
// Blog Image Storage (`blog-images` bucket)
// ---------------------------------------------------------------------
const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function uploadBlogImage(file, folder = "posts") {
  const client = requireClient();
  if (!file) throw new Error("No image file selected.");
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Unsupported image type. Use PNG, JPEG, WebP, or GIF.");
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error("Image exceeds the 5 MB upload limit.");
  }

  const safeName = sanitizeImageFileName(file.name);
  const uniquePrefix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `${folder}/${uniquePrefix}-${safeName}`;

  const { error: uploadError } = await client.storage
    .from(BLOG_IMAGES_BUCKET)
    .upload(path, file, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data } = client.storage.from(BLOG_IMAGES_BUCKET).getPublicUrl(path);
  return {
    path,
    publicUrl: data.publicUrl,
  };
}

export async function listBlogImages(folder = "posts") {
  const client = requireClient();
  const { data, error } = await client.storage
    .from(BLOG_IMAGES_BUCKET)
    .list(folder, {
      limit: 100,
      sortBy: { column: "created_at", order: "desc" },
    });

  if (error) throw error;
  return (data || [])
    .filter((item) => item.name && item.name !== ".emptyFolderPlaceholder")
    .map((item) => {
      const path = `${folder}/${item.name}`;
      const { data: pub } = client.storage.from(BLOG_IMAGES_BUCKET).getPublicUrl(path);
      return {
        id: item.id || path,
        name: item.name,
        path,
        size: item.metadata?.size || 0,
        mimeType: item.metadata?.mimetype || "image/*",
        createdAt: item.created_at,
        publicUrl: pub.publicUrl,
      };
    });
}

export async function deleteBlogImage(path) {
  const client = requireClient();
  const { error } = await client.storage.from(BLOG_IMAGES_BUCKET).remove([path]);
  if (error) throw error;
}

