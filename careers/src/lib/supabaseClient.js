import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

if (!isSupabaseConfigured) {
  console.error(
    "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY at build time. " +
      "Set them in careers/.env locally, or as build variables in Cloudflare."
  );
}

// createClient() throws when the URL is missing, which would crash the whole
// app on load (white page). Export null instead so only applying is affected.
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
      },
    })
  : null;

export const CV_BUCKET = "cv-uploads";
export const APPLICATIONS_TABLE = "job_applications";
