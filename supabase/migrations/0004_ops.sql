-- Author: Nahid Hasan Rayan (NHR)
-- Operational tables. Only the server writes them. Admins read them through is_admin().

create table if not exists public.events (
  id bigserial primary key,
  day date not null default ((now() at time zone 'Asia/Kuala_Lumpur')::date),
  anon_id text,
  user_id uuid references public.profiles on delete set null,
  name text not null,
  props jsonb not null default '{}',
  locale text,
  created_at timestamptz not null default now()
);
create index if not exists events_day_name_idx on public.events (day, name);
create index if not exists events_created_idx on public.events (created_at);

create table if not exists public.error_groups (
  fingerprint text primary key,
  source text not null,
  route text,
  message text not null,
  top_frame text,
  status text not null default 'open' check (status in ('open','resolved','ignored')),
  regressed boolean not null default false,
  count bigint not null default 0,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  resolved_at timestamptz
);
create table if not exists public.error_logs (
  id bigserial primary key,
  fingerprint text not null references public.error_groups on delete cascade,
  request_id text,
  user_id uuid references public.profiles on delete set null,
  context jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists error_logs_fp_idx on public.error_logs (fingerprint, created_at);

create table if not exists public.rate_limits (
  key text not null,
  bucket timestamptz not null,
  count int not null default 0,
  primary key (key, bucket)
);

create table if not exists public.audit_logs (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor uuid,
  action text not null,
  target text,
  meta jsonb not null default '{}'
);
create or replace function private.audit_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- The retention sweep sets this local flag. Nothing else can change or remove audit rows.
  if tg_op = 'DELETE' and current_setting('app.audit_retention', true) = 'on' then
    return old;
  end if;
  raise exception 'audit_logs is append only' using errcode = 'P0001';
end $$;
revoke all on function private.audit_immutable() from public, anon, authenticated;
grant execute on function private.audit_immutable() to service_role;
drop trigger if exists audit_no_change on public.audit_logs;
create trigger audit_no_change before update or delete on public.audit_logs for each row execute function private.audit_immutable();
drop trigger if exists audit_no_truncate on public.audit_logs;
create trigger audit_no_truncate before truncate on public.audit_logs for each statement execute function private.audit_immutable();

create table if not exists public.job_runs (
  id bigserial primary key,
  step text not null,
  kl_day date not null default ((now() at time zone 'Asia/Kuala_Lumpur')::date),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ok boolean,
  detail jsonb not null default '{}'
);
create index if not exists job_runs_step_idx on public.job_runs (step, started_at desc);

create table if not exists public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles on delete cascade,
  to_email text not null,
  template text not null,
  locale text not null default 'en' check (locale in ('en','ms','zh-Hans','ar')),
  payload jsonb not null default '{}',
  priority smallint not null default 3 check (priority between 1 and 3),
  status text not null default 'queued' check (status in ('queued','sent','delivered','failed','bounced','suppressed')),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  provider_id text,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists email_outbox_queue_idx on public.email_outbox (status, priority, next_attempt_at);

create table if not exists public.api_metrics (
  id bigserial primary key,
  at timestamptz not null default now(),
  route text not null,
  method text not null,
  status int not null,
  ms int not null
);
create index if not exists api_metrics_at_idx on public.api_metrics (at);

create table if not exists public.daily_stats (
  day date primary key,
  signups int not null default 0,
  visitors int not null default 0,
  check_runs int not null default 0,
  kit_opens int not null default 0,
  assistant int not null default 0,
  api_p50_ms int,
  api_p95_ms int,
  updated_at timestamptz not null default now()
);
create table if not exists public.health_snapshots (
  id bigserial primary key,
  at timestamptz not null default now(),
  db_ms int,
  db_bytes bigint,
  detail jsonb not null default '{}'
);
create table if not exists public.link_checks (
  id bigserial primary key,
  item_id text references public.kit_items on delete cascade,
  checked_at timestamptz not null default now(),
  http_status int,
  final_url text,
  content_hash text,
  ok boolean
);
create table if not exists public.search_queries (
  day date not null,
  q_norm text not null,
  hits int not null default 0,
  n int not null default 0,
  primary key (day, q_norm)
);
create table if not exists public.problem_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles on delete set null,
  anon_id text,
  email text,
  type text not null check (type in ('bug','wrong_rule','confusing','translation','feedback','wrong_info','idea','contact','other')),
  message text not null check (char_length(message) between 1 and 1500),
  page text, locale text,
  quotable boolean not null default false,
  reply_requested boolean not null default false,
  status text not null default 'open' check (status in ('open','replied','resolved','spam')),
  admin_notes text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

do $$
declare t text;
begin
  foreach t in array array['events','error_groups','error_logs','rate_limits','audit_logs','job_runs','email_outbox','api_metrics',
                          'daily_stats','health_snapshots','link_checks','search_queries','problem_reports'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists admin_read on public.%I', t);
  end loop;
  -- rate_limits has no browser access at all. The rest are admin read only.
  foreach t in array array['events','error_groups','error_logs','audit_logs','job_runs','email_outbox','api_metrics',
                          'daily_stats','health_snapshots','link_checks','search_queries','problem_reports'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy admin_read on public.%I for select to authenticated using (public.is_admin())', t);
  end loop;
end $$;
