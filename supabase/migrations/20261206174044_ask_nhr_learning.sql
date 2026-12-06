-- Author: Nahid Hasan Rayan (NHR)
-- Round 4. Two changes:
-- 1. Profile sync: the name, matric number and terms agreement given at sign-up live in auth
--    metadata only, so staff could not see who a request is from. Copy them into profiles,
--    backfill existing accounts, and keep new sign-ups in sync.
-- 2. Ask NHR learning loop:
--    nhr_questions   redacted questions and the answer given, with no user id. Used for the
--                    admin review queue and, with consent, as a training dataset later.
--    nhr_answers     answers written and approved by an admin. Ask NHR uses them before the model.
--    nhr_item_stats  helpful / not helpful counts per fact or answer. Retrieval ranks with them.
--    nhr_memory      a small per-student context (topics, plans, recent turns), only when the
--                    student turned "Remember my conversations" on. Deleted with the account.

-- ---------------------------------------------------------------- 1. profile sync
alter table public.profiles add column if not exists display_name text check (char_length(display_name) <= 80);
alter table public.profiles add column if not exists matric_no text check (matric_no ~ '^[A-Z0-9]{4,16}$');
alter table public.profiles add column if not exists terms_version text check (char_length(terms_version) <= 20);
alter table public.profiles add column if not exists terms_accepted_at timestamptz;
create index if not exists profiles_matric_idx on public.profiles (matric_no) where matric_no is not null;

create or replace function private.clean_matric(v text) returns text
language sql immutable set search_path = '' as $$
  select case when upper(regexp_replace(coalesce(v, ''), '\s', '', 'g')) ~ '^[A-Z0-9]{4,16}$'
              then upper(regexp_replace(v, '\s', '', 'g')) end
$$;

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_locale text := coalesce(m ->> 'locale', 'en');
  v_src text := m ->> 'acquisition_src';
  v_at timestamptz;
begin
  if v_locale not in ('en','ms','zh-Hans','ar') then v_locale := 'en'; end if;
  if v_src is not null and v_src !~ '^[a-z0-9-]{1,24}$' then v_src := null; end if;
  begin v_at := (m ->> 'terms_accepted_at')::timestamptz; exception when others then v_at := null; end;
  insert into public.profiles (id, email, locale, acquisition_src, display_name, matric_no, terms_version, terms_accepted_at)
  values (new.id, coalesce(new.email, ''), v_locale, v_src,
          nullif(left(btrim(m ->> 'display_name'), 80), ''),
          private.clean_matric(m ->> 'matric_no'),
          nullif(left(m ->> 'terms_version', 20), ''),
          v_at)
  on conflict (id) do nothing;
  return new;
end $$;
revoke all on function private.handle_new_user() from public, anon, authenticated;
revoke all on function private.clean_matric(text) from public, anon, authenticated;
grant execute on function private.clean_matric(text) to service_role;

update public.profiles p set
  display_name = coalesce(p.display_name, nullif(left(btrim(u.raw_user_meta_data ->> 'display_name'), 80), '')),
  matric_no = coalesce(p.matric_no, private.clean_matric(u.raw_user_meta_data ->> 'matric_no')),
  terms_version = coalesce(p.terms_version, nullif(left(u.raw_user_meta_data ->> 'terms_version', 20), ''))
from auth.users u where u.id = p.id;

-- ---------------------------------------------------------------- 2. consents for Ask NHR
alter table public.consents drop constraint if exists consents_scope_check;
alter table public.consents add constraint consents_scope_check
  check (scope in ('telemetry','email_reminders','share_with_office','assistant','product_updates','nhr_memory','nhr_improve'));

-- ---------------------------------------------------------------- 3. learning loop
create table if not exists public.nhr_answers (
  id uuid primary key default gen_random_uuid(),
  question text not null check (char_length(question) between 2 and 300),
  answer text not null check (char_length(answer) between 2 and 2000),
  source_title text check (char_length(source_title) <= 120),
  source_url text check (source_url ~ '^https://' and char_length(source_url) <= 500),
  intents text[] not null default '{}' check (cardinality(intents) <= 6),
  phrases text[] not null default '{}' check (cardinality(phrases) <= 40),
  status text not null default 'published' check (status in ('draft','published','retired')),
  version int not null default 1,
  created_by uuid references auth.users on delete set null,
  updated_by uuid references auth.users on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists nhr_answers_status_idx on public.nhr_answers (status);

create table if not exists public.nhr_questions (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  reply_id text not null unique check (char_length(reply_id) <= 40),
  question text not null check (char_length(question) <= 600),
  cluster text not null check (char_length(cluster) <= 64),
  locale text,
  kind text check (char_length(kind) <= 20),
  intents text[] not null default '{}',
  mode text not null check (mode in ('ai','offline','faq','guide')),
  answer text check (char_length(answer) <= 2400),
  answer_status text,
  cited text[] not null default '{}',
  confidence real,
  model text check (char_length(model) <= 120),
  latency_ms int,
  feedback smallint check (feedback in (-1, 1)),
  feedback_reason text check (feedback_reason in ('wrong','unclear','missing','other')),
  status text not null default 'new' check (status in ('new','needs_review','answered','fine','dismissed')),
  answer_id uuid references public.nhr_answers on delete set null,
  trainable boolean not null default false
);
create index if not exists nhr_questions_cluster_idx on public.nhr_questions (cluster);
create index if not exists nhr_questions_status_idx on public.nhr_questions (status, created_at desc);
create index if not exists nhr_questions_created_idx on public.nhr_questions (created_at);

create table if not exists public.nhr_item_stats (
  item_id text primary key check (char_length(item_id) <= 60),
  shown int not null default 0,
  helpful int not null default 0,
  unhelpful int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.nhr_memory (
  user_id uuid primary key references public.profiles on delete cascade,
  topics jsonb not null default '{}'::jsonb check (jsonb_typeof(topics) = 'object'),
  goals jsonb not null default '[]'::jsonb check (jsonb_typeof(goals) = 'array' and jsonb_array_length(goals) <= 6),
  turns jsonb not null default '[]'::jsonb check (jsonb_typeof(turns) = 'array' and jsonb_array_length(turns) <= 10),
  updated_at timestamptz not null default now()
);

drop trigger if exists nhr_answers_updated_at on public.nhr_answers;
create trigger nhr_answers_updated_at before update on public.nhr_answers for each row execute function private.set_updated_at();

-- Server only, like ai_calls: the app reads and writes with the owner connection.
alter table public.nhr_answers enable row level security;
alter table public.nhr_questions enable row level security;
alter table public.nhr_item_stats enable row level security;
alter table public.nhr_memory enable row level security;
revoke all on public.nhr_answers, public.nhr_questions, public.nhr_item_stats, public.nhr_memory from public, anon, authenticated;
grant all on public.nhr_answers, public.nhr_questions, public.nhr_item_stats, public.nhr_memory to service_role;
revoke all on sequence public.nhr_questions_id_seq from public, anon, authenticated;
