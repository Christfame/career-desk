-- ============================================================
-- Career Desk — CV + profile picture columns (Supabase)
-- ------------------------------------------------------------
-- Owner: paste this whole file into your Supabase project's
-- SQL Editor (Dashboard → SQL Editor → New query) and click Run.
-- It is safe to run more than once.
--
-- Adds to public.profiles:
--   cv_text       — extracted CV text (parsed in the browser)
--   cv_filename   — original uploaded file name
--   cv_updated_at — when the CV was last saved
--   avatar_data   — small resized profile picture (data URL)
--
-- Row Level Security is already ON for profiles (see
-- supabase-setup.sql): each member can only read/write their
-- OWN row, so CVs and pictures stay private to each member.
-- ============================================================

alter table public.profiles
  add column if not exists cv_text       text not null default '',
  add column if not exists cv_filename   text not null default '',
  add column if not exists cv_updated_at timestamptz,
  add column if not exists avatar_data   text not null default '';
