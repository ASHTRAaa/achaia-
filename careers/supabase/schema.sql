-- Achaia Careers — job applications schema + CV storage bucket
-- Run this once in the Supabase SQL Editor (project: idiscgzafdluidmtzxkl)
-- Safe to re-run: every statement is idempotent.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Table: job_applications
-- ---------------------------------------------------------------------
create table if not exists public.job_applications (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),

  role_slug       text not null,
  role_title      text not null,
  department      text,

  name            text not null,
  email           text not null,
  contact         text not null,

  portfolio       text,
  linkedin        text,
  instagram       text,
  other_socials   text[] not null default '{}',

  why_hire        text not null,

  cv_file_path    text not null,
  cv_file_name    text not null,
  cv_file_size    bigint,

  status          text not null default 'new'
                  check (status in ('new', 'reviewed', 'shortlisted', 'rejected', 'hired'))
);

comment on table public.job_applications is
  'Candidate submissions from the Achaia careers site application form.';
comment on column public.job_applications.cv_file_path is
  'Path of the uploaded CV inside the cv-uploads storage bucket.';

create index if not exists job_applications_created_at_idx
  on public.job_applications (created_at desc);
create index if not exists job_applications_role_slug_idx
  on public.job_applications (role_slug);

alter table public.job_applications enable row level security;

-- Anonymous site visitors may only INSERT their own application.
-- No SELECT/UPDATE/DELETE policy exists for anon/authenticated, so by
-- default those are denied — only the service role (used from the
-- Supabase dashboard or a trusted backend) can read/manage applications.
drop policy if exists "Anon can submit applications" on public.job_applications;
create policy "Anon can submit applications"
  on public.job_applications
  for insert
  to anon
  with check (true);

-- ---------------------------------------------------------------------
-- Storage bucket: cv-uploads
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cv-uploads',
  'cv-uploads',
  false, -- private: files are not publicly readable by URL
  5242880, -- 5 MB, matches the frontend's MAX_CV_SIZE_BYTES
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Anonymous visitors may only upload (INSERT) new CVs. They cannot list,
-- read, overwrite, or delete any object — including their own, once sent —
-- so applications can't be tampered with after submission.
drop policy if exists "Anon can upload CVs" on storage.objects;
create policy "Anon can upload CVs"
  on storage.objects
  for insert
  to anon
  with check (bucket_id = 'cv-uploads');
