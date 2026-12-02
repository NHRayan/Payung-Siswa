-- Author: Nahid Hasan Rayan (NHR)
-- Slice D tables: email suppressions (webhook-written), assistant feedback
-- (anon-insertable, no user id, no free text) and AI call metadata (never content).

create table if not exists public.email_suppressions (
  email_hash text primary key,
  reason text not null check (reason in ('hard_bounce','complaint')),
  created_at timestamptz not null default now()
);
alter table public.email_suppressions enable row level security;
revoke all on public.email_suppressions from anon, authenticated;
grant all on public.email_suppressions to service_role;

create table if not exists public.ai_calls (
  id bigserial primary key,
  at timestamptz not null default now(),
  provider text not null,
  intent text,
  mode text not null check (mode in ('ai','lite')),
  outcome text not null check (outcome in ('ok','fallback','refused','error')),
  validation_ok boolean,
  tokens_in int,
  tokens_out int,
  latency_ms int,
  reply_id text,
  locale text,
  user_id uuid references public.profiles on delete set null,
  ip_hash text
);
alter table public.ai_calls enable row level security;
revoke all on public.ai_calls from anon, authenticated;
grant all on public.ai_calls to service_role;
create index if not exists ai_calls_at_idx on public.ai_calls (at);

-- Assistant feedback: no user id, no free text, closed reason codes only.
-- The row is keyed on the hashed reply id so a thumbs rating cannot be traced to a student,
-- and the same reply can only be rated once.
create table if not exists public.assistant_feedback (
  id bigserial primary key,
  reply_id_hash text not null,
  helpful boolean not null,
  reason text check (reason in ('wrong','unclear','missing','other')),
  locale text,
  created_at timestamptz not null default now(),
  unique (reply_id_hash)
);
alter table public.assistant_feedback enable row level security;
revoke all on public.assistant_feedback from public, anon, authenticated;
grant all on public.assistant_feedback to service_role;
create index if not exists assistant_feedback_created_idx on public.assistant_feedback (created_at);
