-- One-time cleanup for a Supabase project that ran the previous version of this app
-- (tables people / relationships / user_roles / allowed_emails).
-- Run this in the SQL editor BEFORE supabase/migrations/20260930000000_family_tree.sql.
-- It deletes the old tables and their data.

drop policy if exists "avatars_upload_authenticated" on storage.objects;
drop policy if exists "avatars_update_owner" on storage.objects;
drop policy if exists "avatars_select_public" on storage.objects;

drop table if exists public.relationships cascade;
drop table if exists public.people cascade;
drop table if exists public.user_roles cascade;
drop table if exists public.allowed_emails cascade;

drop function if exists public.is_allowed_user() cascade;
drop function if exists public.is_admin() cascade;
drop function if exists public.update_updated_at() cascade;
