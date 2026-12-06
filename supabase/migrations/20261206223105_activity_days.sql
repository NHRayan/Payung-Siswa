-- Author: Nahid Hasan Rayan (NHR)
-- Who is active, and when. One row per person per Kuala Lumpur day they used Payung, written at
-- most every few minutes by the API itself. It powers the admin's active today / this week / this
-- month numbers, the daily active chart and each person's activity. No pages, no content, no IP:
-- only that the account was used that day, how many requests, and the first and last time.
create table if not exists public.activity_days (
  user_id uuid not null references public.profiles on delete cascade,
  day date not null,
  hits int not null default 1 check (hits >= 0),
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (user_id, day)
);
create index if not exists activity_days_day_idx on public.activity_days (day);

alter table public.activity_days enable row level security;
revoke all on public.activity_days from public, anon, authenticated;
grant all on public.activity_days to service_role;

-- Start from what is already known: everyone's last sign-in counts as a day of activity.
insert into public.activity_days (user_id, day, hits, first_at, last_at)
select p.id, (u.last_sign_in_at at time zone 'Asia/Kuala_Lumpur')::date, 1, u.last_sign_in_at, u.last_sign_in_at
from public.profiles p join auth.users u on u.id = p.id
where u.last_sign_in_at is not null
on conflict do nothing;

update public.profiles p set last_seen_at = u.last_sign_in_at
from auth.users u where u.id = p.id and p.last_seen_at is null and u.last_sign_in_at is not null;
