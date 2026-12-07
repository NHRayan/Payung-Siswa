-- Author: Nahid Hasan Rayan (NHR)
-- Security monitoring. Payung records what an attacker does against it so the admin is never caught
-- off guard: failed and locked sign-ins, password guessing across many accounts, scanners probing
-- for admin panels, prompt-injection attempts against Ask NHR, blocked addresses that come back,
-- role changes and other sensitive admin actions. The server writes; only admins read, through the
-- API. Kept 60 days (security purpose, stated in the privacy notice).
create table if not exists public.security_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  kind text not null check (kind in (
    'sign_in','login_failed', 'login_locked', 'login_after_failures', 'credential_stuffing', 'mfa_failed',
    'new_device', 'blocked_hit', 'honeypot', 'prompt_injection', 'rate_limited',
    'role_change', 'admin_action', 'account_created', 'request_created', 'feedback_created', 'ip_blocked', 'ip_unblocked')),
  severity text not null check (severity in ('info', 'low', 'medium', 'high', 'critical')),
  user_id uuid references auth.users on delete set null,
  email text check (char_length(email) <= 254),
  ip text check (char_length(ip) <= 64),
  country text check (char_length(country) <= 8),
  city text check (char_length(city) <= 80),
  ua text check (char_length(ua) <= 300),
  device text check (char_length(device) <= 80),
  path text check (char_length(path) <= 200),
  detail jsonb not null default '{}'::jsonb check (jsonb_typeof(detail) = 'object'),
  acked_at timestamptz,
  acked_by uuid references auth.users on delete set null
);
create index if not exists security_events_at_idx on public.security_events (at desc);
create index if not exists security_events_ip_idx on public.security_events (ip, at desc);
create index if not exists security_events_email_idx on public.security_events (email, at desc) where email is not null;
create index if not exists security_events_open_idx on public.security_events (severity, at desc) where acked_at is null;

create table if not exists public.blocked_ips (
  ip text primary key check (char_length(ip) <= 64),
  reason text not null check (char_length(reason) between 2 and 300),
  auto boolean not null default false,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

-- Which alerts each admin wants pushed to their devices.
create table if not exists public.admin_alert_prefs (
  user_id uuid primary key references auth.users on delete cascade,
  level text not null default 'high' check (level in ('critical', 'high', 'medium', 'all')),
  updated_at timestamptz not null default now()
);

alter table public.security_events enable row level security;
alter table public.blocked_ips enable row level security;
alter table public.admin_alert_prefs enable row level security;
revoke all on public.security_events, public.blocked_ips, public.admin_alert_prefs from public, anon, authenticated;
grant all on public.security_events, public.blocked_ips, public.admin_alert_prefs to service_role;
revoke all on sequence public.security_events_id_seq from public, anon, authenticated;

-- Events raised inside the database (below) are pushed to admins by the cron tick; this marks them sent.
alter table public.security_events add column if not exists alerted_at timestamptz;

-- Everything that goes on in the site lands on the Security timeline, whichever code path caused it:
-- sensitive admin actions from the audit log, new accounts, new requests and new problem reports.
create or replace function private.security_from_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_kind text; v_sev text;
begin
  if new.action in ('role.grant', 'role.revoke') then v_kind := 'role_change'; v_sev := 'high';
  elsif new.action in ('password.reset', 'mfa.reset', 'user.disable', 'user.delete', 'account.delete') then v_kind := 'admin_action'; v_sev := 'high';
  elsif new.action in ('user.enable', 'settings.update', 'nhr.dataset.export') then v_kind := 'admin_action'; v_sev := 'medium';
  else return new;
  end if;
  insert into public.security_events (kind, severity, user_id, path, detail)
  values (v_kind, v_sev, new.actor, new.action, jsonb_build_object('action', new.action, 'target', new.target, 'source', 'audit') || coalesce(new.meta - 'reason', '{}'::jsonb));
  return new;
exception when others then return new;  -- the audit row itself must always be written
end $$;
drop trigger if exists security_from_audit on public.audit_logs;
create trigger security_from_audit after insert on public.audit_logs for each row execute function private.security_from_audit();

create or replace function private.security_from_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'profiles' then
    insert into public.security_events (kind, severity, user_id, detail) values ('account_created', 'info', new.id, '{"source":"db"}');
  elsif tg_table_name = 'cases' then
    insert into public.security_events (kind, severity, user_id, path, detail)
    values ('request_created', case when new.case_type = 'complaint' or new.priority = 'high' then 'low' else 'info' end, new.student_id, new.case_type,
      jsonb_build_object('ref', new.public_ref, 'type', new.case_type, 'source', 'db'));
  elsif tg_table_name = 'problem_reports' then
    insert into public.security_events (kind, severity, detail) values ('feedback_created', 'info', '{"source":"db"}');
  end if;
  return new;
exception when others then return new;  -- never block the action being observed
end $$;
drop trigger if exists security_activity on public.profiles;
create trigger security_activity after insert on public.profiles for each row execute function private.security_from_activity();
drop trigger if exists security_activity on public.cases;
create trigger security_activity after insert on public.cases for each row execute function private.security_from_activity();
drop trigger if exists security_activity on public.problem_reports;
create trigger security_activity after insert on public.problem_reports for each row execute function private.security_from_activity();
revoke all on function private.security_from_audit(), private.security_from_activity() from public, anon, authenticated;
grant execute on function private.security_from_audit(), private.security_from_activity() to service_role;
