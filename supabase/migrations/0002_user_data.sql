-- Author: Nahid Hasan Rayan (NHR)
-- Per-user data. The browser reads and writes these tables directly under row level security.

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  locale text not null default 'en' check (locale in ('en','ms','zh-Hans','ar')),
  campus text, faculty text, programme_level text,
  intake text check (intake ~ '^\d{4}-\d{2}$'),
  acquisition_src text check (acquisition_src ~ '^[a-z0-9-]{1,24}$'),
  share_with_office boolean not null default false,
  disabled boolean not null default false,
  reminder_prefs jsonb not null default '{}',
  privacy_version text,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles for each row execute function private.set_updated_at();

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_locale text := coalesce(new.raw_user_meta_data ->> 'locale', 'en');
  v_src text := new.raw_user_meta_data ->> 'acquisition_src';
begin
  if v_locale not in ('en','ms','zh-Hans','ar') then v_locale := 'en'; end if;
  if v_src is not null and v_src !~ '^[a-z0-9-]{1,24}$' then v_src := null; end if;
  insert into public.profiles (id, email, locale, acquisition_src)
  values (new.id, coalesce(new.email, ''), v_locale, v_src)
  on conflict (id) do nothing;
  return new;
end $$;
revoke all on function private.handle_new_user() from public, anon, authenticated;
grant execute on function private.handle_new_user() to service_role;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

create table if not exists public.consents (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  scope text not null check (scope in ('telemetry','email_reminders','share_with_office','assistant','product_updates')),
  granted boolean not null,
  version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, scope)
);
alter table public.consents enable row level security;
drop trigger if exists consents_updated_at on public.consents;
create trigger consents_updated_at before update on public.consents for each row execute function private.set_updated_at();

create table if not exists public.obligations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  type text not null check (type in ('student_pass','passport','insurance','ikad','medical_checkup')),
  expiry date not null check (expiry between '2000-01-01' and '2100-12-31'),
  label text check (char_length(label) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.obligations enable row level security;
create index if not exists obligations_user_idx on public.obligations (user_id);
drop trigger if exists obligations_updated_at on public.obligations;
create trigger obligations_updated_at before update on public.obligations for each row execute function private.set_updated_at();

-- At most 20 obligations per user, safe against two inserts racing.
create or replace function private.enforce_obligation_cap() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  if (select count(*) from public.obligations where user_id = new.user_id) >= 20 then
    raise exception 'obligation limit reached (20)' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.enforce_obligation_cap() from public, anon, authenticated;
grant execute on function private.enforce_obligation_cap() to service_role;
drop trigger if exists obligations_cap on public.obligations;
create trigger obligations_cap before insert on public.obligations for each row execute function private.enforce_obligation_cap();

-- Pure and immutable, so browser roles may run it inside the CHECK constraint. Keys mirror JOURNEY_STEP_KEYS in the contract.
create or replace function public.journey_steps_valid(steps jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case
    when jsonb_typeof(steps) <> 'array' or jsonb_array_length(steps) <> 9 then false
    else not exists (
      select 1 from jsonb_array_elements(steps) with ordinality as e(v, i)
      where (e.v ->> 'key') is distinct from (array['gather_documents','pay_fees','submit_application','emgs_processing',
              'passport_hand_in','passport_returned','immigration_stamp','collect_pass','update_records'])[e.i::int]
         or coalesce(e.v ->> 'status', '') not in ('todo','done','skipped')
    ) end
$$;

create table if not exists public.journeys (
  id uuid primary key default gen_random_uuid(),
  obligation_id uuid not null unique references public.obligations on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  emgs_percent smallint check (emgs_percent between 0 and 100),
  steps jsonb not null check (public.journey_steps_valid(steps)),
  updated_at timestamptz not null default now()
);
alter table public.journeys enable row level security;
create index if not exists journeys_user_idx on public.journeys (user_id);

-- Clients cannot set startedAt, doneAt or updatedBy. This trigger rewrites them on every write.
create or replace function private.journey_stamp() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_actor text := coalesce(auth.uid()::text, 'server');
  v_now text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  v_old jsonb := case when tg_op = 'UPDATE' then old.steps else '[]'::jsonb end;
begin
  new.updated_at := now();
  new.steps := (
    select jsonb_agg(
      case when n.v ->> 'status' = 'todo'
        then jsonb_build_object('key', n.v ->> 'key', 'status', 'todo')
        else jsonb_strip_nulls(jsonb_build_object(
          'key', n.v ->> 'key',
          'status', n.v ->> 'status',
          'startedAt', coalesce(o.v ->> 'startedAt', v_now),
          'doneAt', case when n.v ->> 'status' = 'done'
                      then coalesce(case when o.v ->> 'status' = 'done' then o.v ->> 'doneAt' end, v_now) end,
          'updatedBy', case when o.v ->> 'status' = n.v ->> 'status' then coalesce(o.v ->> 'updatedBy', v_actor) else v_actor end))
      end order by n.i)
    from jsonb_array_elements(new.steps) with ordinality as n(v, i)
    left join jsonb_array_elements(v_old) with ordinality as o(v, i) on o.i = n.i
  );
  return new;
end $$;
revoke all on function private.journey_stamp() from public, anon, authenticated;
grant execute on function private.journey_stamp() to service_role;
drop trigger if exists journeys_stamp on public.journeys;
create trigger journeys_stamp before insert or update on public.journeys for each row execute function private.journey_stamp();

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  obligation_id uuid references public.obligations on delete cascade,
  kind text not null check (kind in ('apply_by','expiry','insurance_window')),
  send_on date not null,
  channel text not null default 'email' check (channel in ('email')),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (obligation_id, kind, send_on)
);
alter table public.reminders enable row level security;

create table if not exists public.kit_progress (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  guide_id text not null,
  step_key text not null,
  done_at timestamptz not null default now(),
  primary key (user_id, guide_id, step_key)
);
alter table public.kit_progress enable row level security;

-- Policies and grants. Writes also require the profile not to be disabled.
do $$
declare t text;
begin
  foreach t in array array['profiles','consents','obligations','journeys','reminders','kit_progress'] loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists admin_read on public.%I', t);
    execute format('create policy admin_read on public.%I for select to authenticated using (public.is_admin())', t);
  end loop;
end $$;

create or replace function public.profile_active() returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and not p.disabled)
$$;
revoke all on function public.profile_active() from public, anon;
grant execute on function public.profile_active() to authenticated, service_role;

drop policy if exists own_select on public.profiles;
create policy own_select on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists own_update on public.profiles;
create policy own_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()) and not disabled);
grant update (locale, campus, faculty, programme_level, intake, acquisition_src, share_with_office, reminder_prefs, privacy_version, last_seen_at)
  on public.profiles to authenticated;

drop policy if exists own_select on public.consents;
create policy own_select on public.consents for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists own_insert on public.consents;
create policy own_insert on public.consents for insert to authenticated with check (user_id = (select auth.uid()) and public.profile_active());
drop policy if exists own_update on public.consents;
create policy own_update on public.consents for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.profile_active());
grant insert (user_id, scope, granted, version), update (granted, version) on public.consents to authenticated;

drop policy if exists own_select on public.obligations;
create policy own_select on public.obligations for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists own_insert on public.obligations;
create policy own_insert on public.obligations for insert to authenticated with check (user_id = (select auth.uid()) and public.profile_active());
drop policy if exists own_update on public.obligations;
create policy own_update on public.obligations for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.profile_active());
drop policy if exists own_delete on public.obligations;
create policy own_delete on public.obligations for delete to authenticated using (user_id = (select auth.uid()));
grant insert (user_id, type, expiry, label), update (type, expiry, label), delete on public.obligations to authenticated;

drop policy if exists own_select on public.journeys;
create policy own_select on public.journeys for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists own_insert on public.journeys;
create policy own_insert on public.journeys for insert to authenticated with check (
  user_id = (select auth.uid()) and public.profile_active()
  and exists (select 1 from public.obligations o where o.id = obligation_id and o.user_id = (select auth.uid())));
drop policy if exists own_update on public.journeys;
create policy own_update on public.journeys for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.profile_active());
drop policy if exists own_delete on public.journeys;
create policy own_delete on public.journeys for delete to authenticated using (user_id = (select auth.uid()));
grant insert (obligation_id, user_id, emgs_percent, steps), update (emgs_percent, steps), delete on public.journeys to authenticated;

drop policy if exists own_select on public.reminders;
create policy own_select on public.reminders for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists own_select on public.kit_progress;
create policy own_select on public.kit_progress for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists own_insert on public.kit_progress;
create policy own_insert on public.kit_progress for insert to authenticated with check (user_id = (select auth.uid()) and public.profile_active());
drop policy if exists own_delete on public.kit_progress;
create policy own_delete on public.kit_progress for delete to authenticated using (user_id = (select auth.uid()));
grant insert (user_id, guide_id, step_key), delete on public.kit_progress to authenticated;
