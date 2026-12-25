-- ============================================================
-- Career Desk — team accounts database setup (Supabase)
-- ------------------------------------------------------------
-- Owner: paste this whole file into your Supabase project's
-- SQL Editor (Dashboard → SQL Editor → New query) and click Run.
-- It is safe to run more than once.
--
-- Creates:
--   profiles      — one row per team member (niche, headline, CV text,
--                   profile picture…)
--   applications  — each member's saved/applied tracker
-- Row Level Security is ON for both: a logged-in member can
-- only read/write their OWN rows (auth.uid() = user_id).
-- Nobody — not even with the public anon key — can see another
-- member's profile or applications through the API.
-- ============================================================

create table if not exists public.profiles (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  full_name          text not null default '',
  headline           text not null default '',
  location           text not null default 'Nigeria',
  niche_terms        text[] not null default '{}',
  experience_summary text not null default '',
  portfolio_url      text not null default '',
  cv_text            text not null default '',
  cv_filename        text not null default '',
  cv_updated_at      timestamptz,
  avatar_data        text not null default '',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table if not exists public.applications (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  job_id         text not null,
  job_title      text not null default '',
  company        text not null default '',
  url            text not null default '',
  status         text not null default 'saved'
                 check (status in ('saved','waiting','applied','interviewing','offer','rejected')),
  notes          text not null default '',
  next_action    text not null default '',
  category       text not null default '',
  category_label text not null default '',
  location_label text not null default '',
  pay_label      text not null default '',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, job_id)
);

create index if not exists applications_user_idx
  on public.applications (user_id, created_at desc);

alter table public.profiles     enable row level security;
alter table public.applications enable row level security;

-- profiles: own row only
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = user_id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = user_id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = user_id);

-- applications: own rows only
drop policy if exists "applications_select_own" on public.applications;
create policy "applications_select_own" on public.applications
  for select using (auth.uid() = user_id);

drop policy if exists "applications_insert_own" on public.applications;
create policy "applications_insert_own" on public.applications
  for insert with check (auth.uid() = user_id);

drop policy if exists "applications_update_own" on public.applications;
create policy "applications_update_own" on public.applications
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "applications_delete_own" on public.applications;
create policy "applications_delete_own" on public.applications
  for delete using (auth.uid() = user_id);

-- Keep updated_at fresh on every change.
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists applications_touch on public.applications;
create trigger applications_touch before update on public.applications
  for each row execute function public.touch_updated_at();
