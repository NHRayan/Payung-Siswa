-- Author: Nahid Hasan Rayan (NHR)
-- Reference data: rule sets, offices, help tasks, kit and FAQ. Public snapshots are readable by anyone.

create table if not exists public.rule_sets (
  version int primary key check (version >= 1),
  published_at timestamptz not null default now(),
  published_by uuid,
  note text,
  data jsonb not null
);
create table if not exists public.rule_draft (
  id int primary key check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.offices (
  id text primary key,
  name jsonb not null,
  campus text not null,
  building text, floor text, room text,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  maps_url text not null check (maps_url like 'https://www.google.com/maps/%'),
  hours jsonb,
  services jsonb not null default '[]',
  task_keywords jsonb not null default '[]',
  status text not null default 'needs_verification' check (status in ('verified','needs_verification')),
  sort int not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.help_tasks (
  id text primary key,
  title jsonb not null,
  summary jsonb not null,
  obligation_type text check (obligation_type in ('student_pass','passport','insurance','ikad','medical_checkup')),
  kit_ids jsonb not null default '[]',
  office_ids jsonb not null default '[]',
  keywords jsonb not null default '[]',
  sort int not null default 0
);
create table if not exists public.kit_items (
  id text primary key,
  category text not null,
  kind text not null check (kind in ('link','guide')),
  title jsonb not null,
  summary jsonb not null,
  url text not null check (url ~ '^https://'),
  source_title text,
  audience jsonb not null default '{}',
  status text not null default 'needs_verification' check (status in ('verified','needs_verification','draft')),
  track_changes boolean not null default false,
  source_fingerprint text,
  last_checked_at timestamptz,
  link_state text not null default 'unchecked' check (link_state in ('unchecked','ok','redirected','broken','changed')),
  synonyms jsonb not null default '{}',
  guide jsonb,
  sort int not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.kit_snapshots (
  version int primary key check (version >= 1),
  published_at timestamptz not null default now(),
  published_by uuid,
  note text,
  snapshot jsonb not null
);
create table if not exists public.faq_items (
  id text primary key,
  topic jsonb not null,
  question jsonb not null,
  answer jsonb,
  status text not null default 'draft' check (status in ('draft','published')),
  source_title text,
  updated_at timestamptz not null default now(),
  check (status = 'draft' or (answer is not null and source_title is not null))
);

do $$
declare t text;
begin
  foreach t in array array['rule_sets','rule_draft','offices','help_tasks','kit_items','kit_snapshots','faq_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists admin_read on public.%I', t);
    execute format('create policy admin_read on public.%I for select to authenticated using (public.is_admin())', t);
  end loop;
  -- Public, non-sensitive snapshots.
  foreach t in array array['rule_sets','kit_snapshots','offices','help_tasks'] loop
    execute format('grant select on public.%I to anon', t);
    execute format('drop policy if exists public_read on public.%I', t);
    execute format('create policy public_read on public.%I for select to anon, authenticated using (true)', t);
  end loop;
end $$;
grant select on public.faq_items to anon;
drop policy if exists public_read on public.faq_items;
create policy public_read on public.faq_items for select to anon, authenticated using (status = 'published');
