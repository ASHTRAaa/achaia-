import DOMPurify from "dompurify";
import { slugify } from "./adminApi";
import {
  EXPERIENCE_ASSETS_BUCKET,
  EXPERIENCE_ASSETS_TABLE,
  EXPERIENCE_SETTINGS_TABLE,
  EXPERIENCES_TABLE,
  supabase,
} from "./supabaseClient";
import { DEFAULT_TIMEZONE } from "./experienceConfig";

function requireClient() {
  if (!supabase) {
    throw new Error(
      "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in admin/.env."
    );
  }
  return supabase;
}

export function validateSafeUrl(rawUrl, allowEmpty = true) {
  if (!rawUrl || !String(rawUrl).trim()) {
    return allowEmpty ? null : new Error("URL is required.");
  }
  const trimmed = String(rawUrl).trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return null;
  try {
    const parsed = new URL(trimmed);
    if (["https:", "http:", "mailto:"].includes(parsed.protocol)) return null;
    return new Error("Only https://, http://, mailto:, or relative / paths are allowed.");
  } catch {
    return new Error("Enter a valid URL (e.g., /contact or https://www.achaialabs.tech).");
  }
}

function generateSecureToken(length = 32) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------------------------------------------------------------------
// Global Emergency Disable Settings
// ---------------------------------------------------------------------
export async function getExperienceSettings() {
  const client = requireClient();
  const { data, error } = await client
    .from(EXPERIENCE_SETTINGS_TABLE)
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error) throw error;
  return data || { id: 1, global_disable: false, disabled_reason: "" };
}

export async function setGlobalExperienceDisable(disabled, reason = "", userEmail = "") {
  const client = requireClient();
  const { data, error } = await client
    .from(EXPERIENCE_SETTINGS_TABLE)
    .update({
      global_disable: Boolean(disabled),
      disabled_reason: String(reason || "").slice(0, 280),
      updated_by: userEmail || null,
    })
    .eq("id", 1)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------
// Experiences CRUD
// ---------------------------------------------------------------------
export async function listExperiences() {
  const client = requireClient();
  const { data, error } = await client
    .from(EXPERIENCES_TABLE)
    .select("*")
    .order("priority", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getExperience(id) {
  const client = requireClient();
  const { data, error } = await client
    .from(EXPERIENCES_TABLE)
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;
  return data;
}

export function sanitizeExperiencePayload(payload, userEmail = "") {
  const name = String(payload.name || "").trim();
  if (!name) throw new Error("Experience name is required.");

  const greeting = payload.configuration?.greeting || {};
  if (greeting.ctaUrl) {
    const ctaErr = validateSafeUrl(greeting.ctaUrl, true);
    if (ctaErr) throw new Error(`Greeting CTA URL: ${ctaErr.message}`);
  }
  if (payload.thumbnail_url) {
    const thumbErr = validateSafeUrl(payload.thumbnail_url, true);
    if (thumbErr) throw new Error(`Thumbnail URL: ${thumbErr.message}`);
  }

  const startsAt = payload.starts_at || null;
  const endsAt = payload.ends_at || null;
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    throw new Error("End date & time must be later than start date & time.");
  }

  const slugBase = slugify(payload.slug || name) || `experience-${Date.now()}`;
  const status = ["draft", "scheduled", "published", "archived"].includes(payload.status)
    ? payload.status
    : "draft";

  const nowIso = new Date().toISOString();

  return {
    name: name.slice(0, 140),
    slug: slugBase.slice(0, 160),
    description: String(payload.description || "").slice(0, 1000),
    category: payload.category || "custom",
    theme: payload.theme || "custom",
    thumbnail_url: payload.thumbnail_url ? String(payload.thumbnail_url).trim() : null,
    status,
    configuration: payload.configuration || {},
    targeting: payload.targeting || {},
    starts_at: startsAt,
    ends_at: endsAt,
    timezone: payload.timezone || DEFAULT_TIMEZONE,
    priority: Math.min(1000, Math.max(0, Math.round(Number(payload.priority ?? 10)))),
    updated_by: userEmail || null,
    published_at:
      status === "published" || status === "scheduled"
        ? payload.published_at || nowIso
        : payload.published_at || null,
    archived_at: status === "archived" ? payload.archived_at || nowIso : null,
  };
}

export async function saveExperience(payload, userEmail = "") {
  const client = requireClient();
  const record = sanitizeExperiencePayload(payload, userEmail);

  if (payload.id) {
    const { data, error } = await client
      .from(EXPERIENCES_TABLE)
      .update(record)
      .eq("id", payload.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const insertRecord = {
    ...record,
    created_by: userEmail || null,
  };

  // Ensure slug uniqueness when creating a new record
  let { data, error } = await client
    .from(EXPERIENCES_TABLE)
    .insert(insertRecord)
    .select()
    .single();

  if (error?.code === "23505") {
    insertRecord.slug = `${record.slug}-${Math.random().toString(36).slice(2, 6)}`;
    const retry = await client
      .from(EXPERIENCES_TABLE)
      .insert(insertRecord)
      .select()
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw error;
  return data;
}

export async function patchExperience(id, updates, userEmail = "") {
  const client = requireClient();
  const { data, error } = await client
    .from(EXPERIENCES_TABLE)
    .update({ ...updates, updated_by: userEmail || null })
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function duplicateExperience(exp, userEmail = "") {
  const payload = {
    ...exp,
    id: undefined,
    name: `${exp.name} (Copy)`,
    slug: `${exp.slug}-copy-${Math.random().toString(36).slice(2, 6)}`,
    status: "draft",
    published_at: null,
    archived_at: null,
  };
  return saveExperience(payload, userEmail);
}

export async function deleteExperience(id) {
  const client = requireClient();
  const { error } = await client.from(EXPERIENCES_TABLE).delete().eq("id", id);
  if (error) throw error;
}

export async function generatePreviewToken(id, hoursValid = 24, userEmail = "") {
  const client = requireClient();
  const token = generateSecureToken(24);
  const expiresAt = new Date(Date.now() + hoursValid * 60 * 60 * 1000).toISOString();

  const { data, error } = await client
    .from(EXPERIENCES_TABLE)
    .update({
      preview_token: token,
      preview_token_expires_at: expiresAt,
      updated_by: userEmail || null,
    })
    .eq("id", id)
    .select("id, preview_token, preview_token_expires_at")
    .single();

  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------
// Custom Decorative Assets (SVG sanitized, PNG, WebP, Lottie JSON)
// ---------------------------------------------------------------------
const MAX_ASSET_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/svg+xml",
  "image/png",
  "image/webp",
  "application/json",
]);

function hasMagicBytes(bytes, signature) {
  if (bytes.length < signature.length) return false;
  return signature.every((byte, idx) => bytes[idx] === byte);
}

async function detectAndValidateFile(file) {
  if (!file) throw new Error("No file selected.");
  if (file.size <= 0) throw new Error("Uploaded file is empty.");
  if (file.size > MAX_ASSET_BYTES) {
    throw new Error("File exceeds the 5 MB upload limit.");
  }

  const lowerName = String(file.name || "").toLowerCase();
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // PNG magic header: 89 50 4E 47 0D 0A 1A 0A
  if (hasMagicBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mimeType: "image/png", blob: new Blob([buffer], { type: "image/png" }) };
  }

  // WebP magic header: RIFF....WEBP
  if (
    hasMagicBytes(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytes.length >= 12 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mimeType: "image/webp", blob: new Blob([buffer], { type: "image/webp" }) };
  }

  // Text-based formats: SVG or Lottie JSON
  const text = new TextDecoder("utf-8", { fatal: false }).decode(buffer).trim();

  if (file.type === "image/svg+xml" || lowerName.endsWith(".svg") || text.startsWith("<svg") || text.startsWith("<?xml")) {
    if (!text.toLowerCase().includes("<svg")) {
      throw new Error("Invalid SVG file content.");
    }
    const sanitized = DOMPurify.sanitize(text, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ["script", "foreignObject", "iframe", "object", "embed", "audio", "video"],
      FORBID_ATTR: [
        "onload",
        "onerror",
        "onclick",
        "onmouseover",
        "onfocus",
        "onanimationstart",
        "xlink:href",
      ],
    });
    if (!sanitized || !sanitized.toLowerCase().includes("<svg")) {
      throw new Error("SVG could not be safely sanitized.");
    }
    return {
      mimeType: "image/svg+xml",
      blob: new Blob([sanitized], { type: "image/svg+xml" }),
    };
  }

  if (file.type === "application/json" || lowerName.endsWith(".json")) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("Invalid JSON file.");
    }
    if (!parsed || typeof parsed !== "object" || (!parsed.layers && !parsed.v)) {
      throw new Error("JSON does not appear to be a valid Lottie animation.");
    }
    return {
      mimeType: "application/json",
      blob: new Blob([JSON.stringify(parsed)], { type: "application/json" }),
    };
  }

  throw new Error(
    "Unsupported file type. Upload a valid SVG, PNG, WebP, or Lottie JSON file (no audio or scripts)."
  );
}

function sanitizeAssetFileName(name) {
  return String(name || "asset")
    .toLowerCase()
    .replace(/[^a-z0-9.-]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

export async function listExperienceAssets() {
  const client = requireClient();
  const { data, error } = await client
    .from(EXPERIENCE_ASSETS_TABLE)
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function uploadExperienceAsset(file, displayName = "", userEmail = "") {
  const client = requireClient();
  const validated = await detectAndValidateFile(file);
  if (!ALLOWED_MIME_TYPES.has(validated.mimeType)) {
    throw new Error("File type is not allowed.");
  }

  const safeName = sanitizeAssetFileName(file.name);
  const path = `decorations/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

  const { error: uploadError } = await client.storage
    .from(EXPERIENCE_ASSETS_BUCKET)
    .upload(path, validated.blob, {
      contentType: validated.mimeType,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data: pub } = client.storage
    .from(EXPERIENCE_ASSETS_BUCKET)
    .getPublicUrl(path);

  const label = String(displayName || file.name || "Decoration Asset")
    .trim()
    .slice(0, 140);

  const { data: record, error: dbError } = await client
    .from(EXPERIENCE_ASSETS_TABLE)
    .insert({
      name: label,
      storage_path: path,
      public_url: pub.publicUrl,
      mime_type: validated.mimeType,
      file_size: validated.blob.size,
      uploaded_by: userEmail || null,
    })
    .select()
    .single();

  if (dbError) throw dbError;
  return record;
}

export async function deleteExperienceAsset(asset) {
  const client = requireClient();
  if (asset?.storage_path) {
    await client.storage.from(EXPERIENCE_ASSETS_BUCKET).remove([asset.storage_path]);
  }
  const { error } = await client
    .from(EXPERIENCE_ASSETS_TABLE)
    .delete()
    .eq("id", asset.id);
  if (error) throw error;
}

