-- Achaia Labs Experience Studio — Schema, RLS, Storage & Safe Public RPCs
-- Run this once in the Supabase SQL Editor (same project as careers/ & admin/).
-- Safe to re-run: every statement is idempotent.
-- NOTE: Zero audio functionality by design.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Global Settings (Emergency Disable Switch)
-- ---------------------------------------------------------------------
create table if not exists public.experience_settings (
  id             integer primary key default 1 check (id = 1),
  global_disable boolean not null default false,
  disabled_reason text not null default '',
  updated_by     text,
  updated_at     timestamptz not null default now()
);

insert into public.experience_settings (id, global_disable, disabled_reason)
values (1, false, '')
on conflict (id) do nothing;

alter table public.experience_settings enable row level security;

drop policy if exists "Admins can read experience settings" on public.experience_settings;
create policy "Admins can read experience settings"
  on public.experience_settings
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update experience settings" on public.experience_settings;
create policy "Admins can update experience settings"
  on public.experience_settings
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop trigger if exists trg_experience_settings_updated_at on public.experience_settings;
create trigger trg_experience_settings_updated_at
  before update on public.experience_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 2. Table: experiences
-- ---------------------------------------------------------------------
create table if not exists public.experiences (
  id                       uuid primary key default gen_random_uuid(),
  name                     text not null check (char_length(trim(name)) between 1 and 140),
  slug                     text not null unique check (char_length(trim(slug)) between 1 and 160),
  description              text not null default '' check (char_length(description) <= 1000),
  category                 text not null default 'custom'
                           check (category in ('christmas', 'new-year', 'festival', 'celebration', 'product-launch', 'custom')),
  theme                    text not null default 'custom'
                           check (theme in ('christmas', 'new-year', 'diwali', 'holi', 'celebration', 'product-launch', 'custom')),
  thumbnail_url            text,
  status                   text not null default 'draft'
                           check (status in ('draft', 'scheduled', 'published', 'archived')),

  -- Structured safe configuration JSON (no executable JS or audio)
  configuration            jsonb not null default '{}'::jsonb,
  targeting                jsonb not null default '{}'::jsonb,

  -- Scheduling (UTC timestamps; UI interprets in `timezone`, default Asia/Kolkata)
  starts_at                timestamptz,
  ends_at                  timestamptz,
  timezone                 text not null default 'Asia/Kolkata',
  priority                 integer not null default 10 check (priority between 0 and 1000),

  -- Secure expiring preview link token
  preview_token            text unique,
  preview_token_expires_at timestamptz,

  -- Audit fields
  created_by               text,
  updated_by               text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  published_at             timestamptz,
  archived_at              timestamptz,

  constraint experiences_valid_window check (
    starts_at is null or ends_at is null or ends_at > starts_at
  ),
  constraint experiences_safe_thumbnail_url check (
    thumbnail_url is null or thumbnail_url ~* '^(https?://|/)'
  )
);

create index if not exists experiences_active_lookup_idx
  on public.experiences (status, priority desc, starts_at, ends_at);

create index if not exists experiences_preview_token_idx
  on public.experiences (preview_token)
  where preview_token is not null;

drop trigger if exists trg_experiences_updated_at on public.experiences;
create trigger trg_experiences_updated_at
  before update on public.experiences
  for each row execute function public.set_updated_at();

alter table public.experiences enable row level security;

-- Restrict direct table access strictly to authenticated admins.
-- Public visitors fetch ONLY sanitized active config through RPCs below.
drop policy if exists "Admins can select experiences" on public.experiences;
create policy "Admins can select experiences"
  on public.experiences
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can insert experiences" on public.experiences;
create policy "Admins can insert experiences"
  on public.experiences
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update experiences" on public.experiences;
create policy "Admins can update experiences"
  on public.experiences
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete experiences" on public.experiences;
create policy "Admins can delete experiences"
  on public.experiences
  for delete
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- 3. Table: experience_assets (Metadata for uploaded decorations)
-- ---------------------------------------------------------------------
create table if not exists public.experience_assets (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(trim(name)) between 1 and 140),
  storage_path text not null unique,
  public_url   text not null,
  mime_type    text not null check (mime_type in ('image/svg+xml', 'image/png', 'image/webp', 'application/json')),
  file_size    bigint not null check (file_size > 0 and file_size <= 5242880),
  uploaded_by  text,
  created_at   timestamptz not null default now()
);

create index if not exists experience_assets_created_idx
  on public.experience_assets (created_at desc);

alter table public.experience_assets enable row level security;

drop policy if exists "Admins can view experience assets" on public.experience_assets;
create policy "Admins can view experience assets"
  on public.experience_assets
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can insert experience assets" on public.experience_assets;
create policy "Admins can insert experience assets"
  on public.experience_assets
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can delete experience assets" on public.experience_assets;
create policy "Admins can delete experience assets"
  on public.experience_assets
  for delete
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- 4. Storage Bucket: experience-assets (Public read, Admin write/delete)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'experience-assets',
  'experience-assets',
  true,
  5242880, -- 5 MB
  array['image/svg+xml', 'image/png', 'image/webp', 'application/json']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view experience assets" on storage.objects;
create policy "Public can view experience assets"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'experience-assets');

drop policy if exists "Admins can upload experience assets" on storage.objects;
create policy "Admins can upload experience assets"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'experience-assets' and public.is_admin());

drop policy if exists "Admins can delete experience assets" on storage.objects;
create policy "Admins can delete experience assets"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'experience-assets' and public.is_admin());

-- ---------------------------------------------------------------------
-- 5. Safe Public RPC: get_active_experience()
--    Deterministically returns the single highest-priority active
--    published/scheduled experience for now(), or NULL when none or
--    when the global kill switch is enabled.
--    Conflict resolution: priority DESC, published_at DESC, updated_at DESC, id ASC.
-- ---------------------------------------------------------------------
create or replace function public.get_active_experience()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case
    when exists (
      select 1 from public.experience_settings where id = 1 and global_disable = true
    ) then null
    else (
      select jsonb_build_object(
        'id', e.id,
        'name', e.name,
        'slug', e.slug,
        'category', e.category,
        'theme', e.theme,
        'configuration', e.configuration,
        'targeting', e.targeting,
        'starts_at', e.starts_at,
        'ends_at', e.ends_at,
        'timezone', e.timezone,
        'priority', e.priority,
        'updated_at', e.updated_at
      )
      from public.experiences e
      where e.status in ('published', 'scheduled')
        and (e.starts_at is null or e.starts_at <= now())
        and (e.ends_at is null or e.ends_at > now())
      order by
        e.priority desc,
        coalesce(e.published_at, e.updated_at) desc,
        e.updated_at desc,
        e.id asc
      limit 1
    )
  end;
$$;

grant execute on function public.get_active_experience() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. Secure Preview RPC: get_preview_experience(p_token)
--    Returns a single experience matching a valid, unexpired token.
--    Never exposes admin emails, internal descriptions, or other drafts.
-- ---------------------------------------------------------------------
create or replace function public.get_preview_experience(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p_token is null or char_length(trim(p_token)) < 16 then null
    else (
      select jsonb_build_object(
        'id', e.id,
        'name', e.name,
        'slug', e.slug,
        'category', e.category,
        'theme', e.theme,
        'configuration', e.configuration,
        'targeting', e.targeting,
        'starts_at', e.starts_at,
        'ends_at', e.ends_at,
        'timezone', e.timezone,
        'priority', e.priority,
        'updated_at', e.updated_at,
        'is_preview', true
      )
      from public.experiences e
      where e.preview_token = p_token
        and e.preview_token_expires_at is not null
        and e.preview_token_expires_at > now()
      limit 1
    )
  end;
$$;

grant execute on function public.get_preview_experience(text) to anon, authenticated;

