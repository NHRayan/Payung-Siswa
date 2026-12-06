-- Author: Nahid Hasan Rayan (NHR)
-- Web push reminders. Email is limited to a few messages an hour on the free plan, so reminders
-- go to the student's browser or installed app instead. A subscription row holds the browser's
-- push endpoint and the reminder times that device asked for (titles, times and app links only;
-- no documents). push_sent makes each reminder go out once.

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique check (length(endpoint) between 10 and 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  schedule jsonb not null default '[]'::jsonb check (jsonb_typeof(schedule) = 'array' and jsonb_array_length(schedule) <= 40),
  user_agent text check (length(user_agent) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_sent_at timestamptz,
  failures int not null default 0
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table if not exists public.push_sent (
  subscription_id uuid not null references public.push_subscriptions on delete cascade,
  key text not null check (length(key) <= 80),
  sent_at timestamptz not null default now(),
  primary key (subscription_id, key)
);
create index if not exists push_sent_at_idx on public.push_sent (sent_at);

-- Server only: the app reads and writes these with the owner connection.
alter table public.push_subscriptions enable row level security;
alter table public.push_sent enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
revoke all on public.push_sent from public, anon, authenticated;
grant all on public.push_subscriptions to service_role;
grant all on public.push_sent to service_role;
