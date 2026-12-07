-- Author: Nahid Hasan Rayan (NHR)
-- Stand-ins for what Supabase provides, so migrations and pgTAP tests run on a plain Postgres. Never applied to the hosted project.
do $$ begin
  create role anon nologin; exception when duplicate_object then null;
end $$;
do $$ begin
  create role authenticated nologin; exception when duplicate_object then null;
end $$;
do $$ begin
  create role service_role nologin bypassrls; exception when duplicate_object then null;
end $$;
create schema if not exists extensions;
create extension if not exists pgtap with schema public;
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  last_sign_in_at timestamptz
);
create table if not exists auth.mfa_factors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade,
  factor_type text, status text
);
create or replace function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                  (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid
$$;
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim', true), ''), nullif(current_setting('request.jwt.claims', true), ''))::jsonb
$$;
grant usage on schema auth, extensions, public to anon, authenticated, service_role;
grant execute on function auth.uid(), auth.jwt() to anon, authenticated, service_role;
