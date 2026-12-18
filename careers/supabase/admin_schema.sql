-- Achaia Labs Admin Panel — Schema, Auth Allowlist, RLS & Storage
-- Run this once in the Supabase SQL Editor (project: idiscgzafdluidmtzxkl)
-- Safe to re-run: every statement is idempotent.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Admin Users Allowlist + Helper Function
-- ---------------------------------------------------------------------
create table if not exists public.admin_users (
  email       text primary key,
  full_name   text,
  role        text not null default 'admin' check (role in ('owner', 'admin', 'editor')),
  created_at  timestamptz not null default now()
);

comment on table public.admin_users is
  'Emails permitted to manage jobs, applications, blogs, and media from the Admin Panel.';

-- Seed initial admin emails (update/add yours before running, then create matching
-- Auth users in Supabase Dashboard -> Authentication -> Users -> Add user).
insert into public.admin_users (email, full_name, role)
values
  ('achaialabs@gmail.com', 'Achaia Labs', 'owner'),
  ('contact@achaialabs.tech', 'Achaia Labs Team', 'owner'),
  ('ayuwarrior2004ayush@gmail.com', 'Ayush Aman', 'admin')
on conflict (email) do nothing;

alter table public.admin_users enable row level security;

-- Helper used by RLS policies to verify signed-in user is in admin_users
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users au
    where lower(au.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "Admins can read own allowlist row" on public.admin_users;
create policy "Admins can read own allowlist row"
  on public.admin_users
  for select
  to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) or public.is_admin());

-- Auto-update updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Table: job_roles (Managed from Admin Panel, read by careers/)
-- ---------------------------------------------------------------------
create table if not exists public.job_roles (
  id                     uuid primary key default gen_random_uuid(),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),

  slug                   text not null unique,
  title                  text not null,
  department             text not null default 'Engineering',
  departments            text[] not null default '{}',
  focus_area             text not null default '',
  type                   text not null default 'Full-Time',
  location               text not null default 'Remote',
  is_remote              boolean not null default true,
  compensation           text not null default '',

  summary                text not null default '',
  about                  text not null default '',
  responsibilities       text[] not null default '{}',
  requirements           text[] not null default '{}',
  nice_to_have           text[] not null default '{}',

  status                 text not null default 'draft'
                         check (status in ('draft', 'open', 'paused', 'closed')),
  accepting_applications boolean not null default true,
  sort_order             integer not null default 0
);

create index if not exists job_roles_status_idx on public.job_roles (status, sort_order);

drop trigger if exists trg_job_roles_updated_at on public.job_roles;
create trigger trg_job_roles_updated_at
  before update on public.job_roles
  for each row execute function public.set_updated_at();

alter table public.job_roles enable row level security;

-- Public visitors can read open or paused roles (draft & closed remain private)
drop policy if exists "Public can view open and paused roles" on public.job_roles;
create policy "Public can view open and paused roles"
  on public.job_roles
  for select
  to anon, authenticated
  using (status in ('open', 'paused') or public.is_admin());

drop policy if exists "Admins can insert job roles" on public.job_roles;
create policy "Admins can insert job roles"
  on public.job_roles
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update job roles" on public.job_roles;
create policy "Admins can update job roles"
  on public.job_roles
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete job roles" on public.job_roles;
create policy "Admins can delete job roles"
  on public.job_roles
  for delete
  to authenticated
  using (public.is_admin());

-- Seed existing role from careers/src/data/roles.js
insert into public.job_roles (
  slug, title, department, departments, focus_area, type, location, is_remote,
  compensation, summary, about, responsibilities, requirements, nice_to_have,
  status, accepting_applications, sort_order
)
values (
  'social-media-lead-acquisition',
  'Social Media x Lead Acquisition',
  'Marketing & Operations',
  array['Marketing', 'Operations'],
  'Social Media · Lead Acquisition',
  'Full-Time',
  'Remote',
  true,
  'Fixed Base Salary + Qualified Lead & Performance Incentives',
  'Own Achaia Labs'' social presence and outbound/inbound lead engine—turning real engineering builds, client transformations, and founder insights into high-converting conversations and qualified discovery calls.',
  'At Achaia Labs, brand storytelling and pipeline generation work together. In this hybrid Full-Time Remote role, you will manage our content and social growth across LinkedIn, Instagram, and X while running targeted lead acquisition—identifying high-intent D2C, retail, and B2B prospects, engaging decision-makers, and turning attention into booked sales calls.',
  array[
    'Own and execute the content calendar across LinkedIn, Instagram, and X (@achaialabs)—turning shipped Shopify, ERP, app, and AI automation projects into crisp posts, carousels, and short-form reels.',
    'Research and curate high-intent prospect lists across target industries (D2C brands, growing SMEs, logistics, and funded startups) using LinkedIn Sales Navigator, Apollo, or similar tools.',
    'Run multi-channel outbound and social-selling outreach (DMs, LinkedIn connection sequences, and personalized cold emails) that spark genuine replies.',
    'Collaborate with founders to polish leadership posts, launch case study stories, and convert social engagement/inbound DMs into qualified discovery calls.',
    'Track weekly social reach, reply rates, and qualified meetings booked—iterating rapidly on hooks, messaging angles, and prospect segments.'
  ],
  array[
    '1–3 years combining social media content/growth with B2B lead generation, SDR/BDR outreach, or agency growth.',
    'Sharp copywriting instincts—you write punchy social posts and human outreach messages that earn replies rather than sounding templated.',
    'Strong visual taste and ability to create clean carousels, graphics, or short product clips (Figma, Canva, CapCut, or similar).',
    'Data-driven and self-directed—comfortable working remotely with clear weekly content and qualified-lead targets.'
  ],
  array[
    'Experience growing tech studios, SaaS brands, or founder LinkedIn accounts alongside outbound pipeline.',
    'Familiarity with Shopify/e-commerce ecosystems, B2B automation tools, or CRM tracking (Notion, HubSpot, Pipedrive).'
  ],
  'open',
  true,
  1
)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------
-- 3. Admin Policies for Existing job_applications & cv-uploads
-- ---------------------------------------------------------------------
drop policy if exists "Admins can view applications" on public.job_applications;
create policy "Admins can view applications"
  on public.job_applications
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update applications" on public.job_applications;
create policy "Admins can update applications"
  on public.job_applications
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete applications" on public.job_applications;
create policy "Admins can delete applications"
  on public.job_applications
  for delete
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can read CVs" on storage.objects;
create policy "Admins can read CVs"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'cv-uploads' and public.is_admin());

-- ---------------------------------------------------------------------
-- 4. Table: blog_posts (Managed from Admin Panel, read by main site)
-- ---------------------------------------------------------------------
create table if not exists public.blog_posts (
  id                 uuid primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  slug               text not null unique,
  title              text not null,
  excerpt            text not null default '',
  category           text not null default 'Web Development',
  primary_keyword    text not null default '',
  search_intent      text not null default '',
  meta_title         text not null default '',
  meta_description   text not null default '',
  cover_image_url    text,

  -- TipTap rich HTML body (used for new/edited posts)
  content_html       text not null default '',
  -- Legacy multi-section format (preserved for migrated static articles)
  sections           jsonb not null default '[]'::jsonb,
  table_of_contents  jsonb not null default '[]'::jsonb,
  faqs               jsonb not null default '[]'::jsonb,
  external_resources jsonb not null default '[]'::jsonb,
  related_slugs      text[] not null default '{}',

  service_link       text not null default '',
  service_name       text not null default '',
  case_study_link    text not null default '',
  case_study_name    text not null default '',
  cta                jsonb,

  author_name        text not null default 'Achaia Labs Engineering Team',
  author_role        text not null default 'Product Engineering & Systems Architecture',
  read_time          text not null default '5 min read',
  publish_date       date not null default current_date,
  modified_date      date not null default current_date,

  status             text not null default 'draft'
                     check (status in ('draft', 'published', 'archived'))
);

create index if not exists blog_posts_status_date_idx
  on public.blog_posts (status, publish_date desc);

drop trigger if exists trg_blog_posts_updated_at on public.blog_posts;
create trigger trg_blog_posts_updated_at
  before update on public.blog_posts
  for each row execute function public.set_updated_at();

alter table public.blog_posts enable row level security;

drop policy if exists "Public can read published blog posts" on public.blog_posts;
create policy "Public can read published blog posts"
  on public.blog_posts
  for select
  to anon, authenticated
  using (status = 'published' or public.is_admin());

drop policy if exists "Admins can insert blog posts" on public.blog_posts;
create policy "Admins can insert blog posts"
  on public.blog_posts
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update blog posts" on public.blog_posts;
create policy "Admins can update blog posts"
  on public.blog_posts
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete blog posts" on public.blog_posts;
create policy "Admins can delete blog posts"
  on public.blog_posts
  for delete
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- 5. Storage bucket: blog-images (Public read, Admin write/delete)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'blog-images',
  'blog-images',
  true,
  5242880, -- 5 MB
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view blog images" on storage.objects;
create policy "Public can view blog images"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'blog-images');

drop policy if exists "Admins can upload blog images" on storage.objects;
create policy "Admins can upload blog images"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'blog-images' and public.is_admin());

drop policy if exists "Admins can update blog images" on storage.objects;
create policy "Admins can update blog images"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'blog-images' and public.is_admin())
  with check (bucket_id = 'blog-images' and public.is_admin());

drop policy if exists "Admins can delete blog images" on storage.objects;
create policy "Admins can delete blog images"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'blog-images' and public.is_admin());

