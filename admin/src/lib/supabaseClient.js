import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export const ADMIN_USERS_TABLE = "admin_users";
export const JOB_ROLES_TABLE = "job_roles";
export const APPLICATIONS_TABLE = "job_applications";
export const BLOG_POSTS_TABLE = "blog_posts";
export const EXPERIENCES_TABLE = "experiences";
export const EXPERIENCE_SETTINGS_TABLE = "experience_settings";
export const EXPERIENCE_ASSETS_TABLE = "experience_assets";
export const CV_BUCKET = "cv-uploads";
export const BLOG_IMAGES_BUCKET = "blog-images";
export const EXPERIENCE_ASSETS_BUCKET = "experience-assets";

export const MAIN_SITE_URL = (
  import.meta.env.VITE_MAIN_SITE_URL || "https://www.achaialabs.tech"
).replace(/\/$/, "");

export const CAREERS_SITE_URL = (
  import.meta.env.VITE_CAREERS_SITE_URL || "https://careers.achaialabs.tech"
).replace(/\/$/, "");

