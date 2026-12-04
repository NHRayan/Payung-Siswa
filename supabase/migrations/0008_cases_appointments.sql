-- Author: Nahid Hasan Rayan (NHR)
-- Staff roles, unified cases, and appointments with concurrency-safe booking.
--
-- Access model: the browser can only READ its own cases, appointments and student-visible
-- messages and events. Every write goes through the private functions below, which the server
-- calls with the service role. Each function re-checks who the actor is and what they may do,
-- so a bug in a route handler cannot widen access.

-- ---------------------------------------------------------------------------------------------
-- Staff roles. Admin stays in public.admins. A revoked row stops granting access on the next call.
-- office_id null on a staff row means every office for that role (a supervisor).
-- ---------------------------------------------------------------------------------------------
create table if not exists public.staff_roles (
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('utm_staff','iss')),
  office_id text references public.offices on delete set null,
  display_name text check (char_length(display_name) <= 80),
  status text not null default 'active' check (status in ('active','revoked')),
  granted_by uuid references auth.users on delete set null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  reason text check (char_length(reason) <= 300),
  primary key (user_id, role)
);

create table if not exists public.appointment_types (
  id text primary key check (id ~ '^[a-z0-9-]{3,40}$'),
  destination_role text not null check (destination_role in ('utm_staff','iss')),
  office_id text references public.offices on delete set null,
  title text not null check (char_length(title) between 3 and 80),
  duration_min int not null default 20 check (duration_min between 5 and 120),
  lead_time_min int not null default 60 check (lead_time_min between 0 and 20160),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists appointment_types_updated_at on public.appointment_types;
create trigger appointment_types_updated_at before update on public.appointment_types for each row execute function private.set_updated_at();

create table if not exists public.appointment_slots (
  id uuid primary key default gen_random_uuid(),
  appointment_type_id text not null references public.appointment_types on delete cascade,
  staff_user_id uuid references auth.users on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity int not null default 1 check (capacity between 1 and 20),
  reserved_count int not null default 0,
  status text not null default 'open' check (status in ('open','closed')),
  version int not null default 1,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (reserved_count between 0 and capacity),
  unique nulls not distinct (appointment_type_id, staff_user_id, starts_at)
);
create index if not exists appointment_slots_open_idx on public.appointment_slots (appointment_type_id, starts_at) where status = 'open';

-- ---------------------------------------------------------------------------------------------
-- Cases: one model for enquiries, service requests, appointments, AI escalations, complaints, referrals.
-- student_id goes null when the account is deleted. The case record stays under the retention policy.
-- ---------------------------------------------------------------------------------------------
create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique default ('PS-' || upper(substr(md5(gen_random_uuid()::text), 1, 5)) || '-' || upper(substr(md5(gen_random_uuid()::text), 6, 5))),
  student_id uuid references public.profiles on delete set null,
  case_type text not null check (case_type in ('enquiry','service_request','appointment','ai_escalation','complaint','referral')),
  category text check (char_length(category) <= 40),
  subject text not null check (char_length(subject) between 1 and 120),
  status text not null default 'open' check (status in ('open','triage','awaiting_student','in_progress','resolved','closed')),
  priority text not null default 'normal' check (priority in ('normal','high')),
  sensitivity text not null default 'standard' check (sensitivity in ('standard','restricted')),
  owner_role text not null check (owner_role in ('utm_staff','iss')),
  owner_user_id uuid references auth.users on delete set null,
  office_id text references public.offices on delete set null,
  idempotency_key text check (char_length(idempotency_key) between 8 and 64),
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (student_id, idempotency_key)
);
create index if not exists cases_student_idx on public.cases (student_id, created_at desc);
create index if not exists cases_queue_idx on public.cases (owner_role, office_id, status, created_at);
create index if not exists cases_owner_idx on public.cases (owner_user_id) where owner_user_id is not null;
drop trigger if exists cases_updated_at on public.cases;
create trigger cases_updated_at before update on public.cases for each row execute function private.set_updated_at();

create table if not exists public.case_events (
  id bigserial primary key,
  case_id uuid not null references public.cases on delete cascade,
  actor_id uuid,
  actor_role text not null check (actor_role in ('student','utm_staff','iss','admin','system')),
  event_type text not null check (char_length(event_type) between 1 and 40),
  from_status text,
  to_status text,
  reason text check (char_length(reason) <= 300),
  visibility text not null default 'student' check (visibility in ('student','internal')),
  created_at timestamptz not null default now()
);
create index if not exists case_events_case_idx on public.case_events (case_id, id);

create table if not exists public.case_messages (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases on delete cascade,
  sender_id uuid,
  sender_role text not null check (sender_role in ('student','utm_staff','iss','admin')),
  body text not null check (char_length(body) between 1 and 2000),
  visibility text not null default 'student' check (visibility in ('student','internal')),
  created_at timestamptz not null default now()
);
create index if not exists case_messages_case_idx on public.case_messages (case_id, created_at);

create or replace function private.history_append_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% is append only', tg_table_name using errcode = 'P0001';
end $$;
revoke all on function private.history_append_only() from public, anon, authenticated;
grant execute on function private.history_append_only() to service_role;
drop trigger if exists case_events_no_change on public.case_events;
create trigger case_events_no_change before update or delete on public.case_events for each row execute function private.history_append_only();
drop trigger if exists case_messages_no_update on public.case_messages;
create trigger case_messages_no_update before update on public.case_messages for each row execute function private.history_append_only();

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null unique references public.cases on delete cascade,
  student_id uuid references public.profiles on delete set null,
  appointment_type_id text not null references public.appointment_types,
  slot_id uuid references public.appointment_slots on delete set null,
  topic text not null check (char_length(topic) between 1 and 120),
  summary text check (char_length(summary) <= 500),
  status text not null default 'requested' check (status in ('requested','confirmed','declined','cancelled','completed','no_show')),
  requested_at timestamptz not null default now(),
  confirmed_at timestamptz,
  confirmed_by uuid,
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 64),
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, idempotency_key)
);
create index if not exists appointments_student_idx on public.appointments (student_id, created_at desc);
create index if not exists appointments_slot_idx on public.appointments (slot_id) where status in ('requested','confirmed');
-- A student cannot hold the same slot twice, whatever the application does.
create unique index if not exists appointments_one_active_per_slot on public.appointments (student_id, slot_id) where status in ('requested','confirmed');
drop trigger if exists appointments_updated_at on public.appointments;
create trigger appointments_updated_at before update on public.appointments for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------------------------
-- Row level security. Browser roles read their own rows only. They cannot write anything here.
-- ---------------------------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['staff_roles','appointment_types','appointment_slots','cases','case_events','case_messages','appointments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  grant usage, select on sequence public.case_events_id_seq to service_role;
end $$;

grant select on public.cases, public.appointments, public.case_events, public.case_messages to authenticated;
drop policy if exists own_select on public.cases;
create policy own_select on public.cases for select to authenticated using (student_id = (select auth.uid()));
drop policy if exists own_select on public.appointments;
create policy own_select on public.appointments for select to authenticated using (student_id = (select auth.uid()));
drop policy if exists own_visible_select on public.case_events;
create policy own_visible_select on public.case_events for select to authenticated
  using (visibility = 'student' and exists (select 1 from public.cases c where c.id = case_id and c.student_id = (select auth.uid())));
drop policy if exists own_visible_select on public.case_messages;
create policy own_visible_select on public.case_messages for select to authenticated
  using (visibility = 'student' and exists (select 1 from public.cases c where c.id = case_id and c.student_id = (select auth.uid())));

-- ---------------------------------------------------------------------------------------------
-- Access helpers
-- ---------------------------------------------------------------------------------------------
create or replace function private.is_admin_user(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user is not null and exists (select 1 from public.admins a where a.user_id = p_user)
$$;

-- Active staff member of a role whose office scope covers the office. Null on either side matches.
create or replace function private.staff_in_scope(p_user uuid, p_role text, p_office text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user is not null and exists (
    select 1 from public.staff_roles s
    where s.user_id = p_user and s.role = p_role and s.status = 'active'
      and (s.office_id is null or p_office is null or s.office_id = p_office))
$$;

-- In what capacity may this actor act on this case: 'student', 'admin', 'staff', or null for none.
-- A restricted case is open to staff only while unassigned (so someone can claim it) or when they own it.
create or replace function private.case_actor(p_actor uuid, p_case uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare c public.cases%rowtype;
begin
  if p_actor is null then return null; end if;
  select * into c from public.cases where id = p_case;
  if not found then return null; end if;
  if c.student_id = p_actor then return 'student'; end if;
  if private.is_admin_user(p_actor) then return 'admin'; end if;
  if private.staff_in_scope(p_actor, c.owner_role, c.office_id)
     and (c.sensitivity = 'standard' or c.owner_user_id is null or c.owner_user_id = p_actor) then return 'staff'; end if;
  return null;
end $$;

create or replace function private.student_active(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_student and not p.disabled)
$$;

-- ---------------------------------------------------------------------------------------------
-- Cases
-- ---------------------------------------------------------------------------------------------
-- A student opens a case. Same idempotency key from the same student returns the same case.
-- Complaints are always restricted. At most 10 new cases per student per day.
create or replace function private.open_case(
  p_student uuid, p_type text, p_category text, p_subject text, p_body text,
  p_owner_role text, p_office text, p_key text)
returns table (out_case_id uuid, out_public_ref text, out_replayed boolean)
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_ref text; v_sens text;
begin
  if p_key is null or char_length(p_key) < 8 then raise exception 'IDEMPOTENCY_KEY_REQUIRED' using errcode = 'P0001'; end if;
  if p_type not in ('enquiry','service_request','ai_escalation','complaint','referral') then raise exception 'BAD_CASE_TYPE' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_student::text, 11));
  select c.id, c.public_ref into v_id, v_ref from public.cases c where c.student_id = p_student and c.idempotency_key = p_key;
  if found then return query select v_id, v_ref, true; return; end if;
  if not private.student_active(p_student) then raise exception 'ACCOUNT_DISABLED' using errcode = 'P0001'; end if;
  if (select count(*) from public.cases c where c.student_id = p_student and c.created_at > now() - interval '1 day') >= 10 then
    raise exception 'TOO_MANY_CASES' using errcode = 'P0001';
  end if;
  v_sens := case when p_type = 'complaint' then 'restricted' else 'standard' end;
  insert into public.cases (student_id, case_type, category, subject, owner_role, office_id, sensitivity, idempotency_key)
  values (p_student, p_type, p_category, p_subject, p_owner_role, p_office, v_sens, p_key)
  returning id, public_ref into v_id, v_ref;
  if p_body is not null and char_length(trim(p_body)) > 0 then
    insert into public.case_messages (case_id, sender_id, sender_role, body, visibility) values (v_id, p_student, 'student', p_body, 'student');
  end if;
  insert into public.case_events (case_id, actor_id, actor_role, event_type, to_status, visibility) values (v_id, p_student, 'student', 'created', 'open', 'student');
  return query select v_id, v_ref, false;
end $$;

-- Adds a message. Students write student-visible messages on their own open cases only.
-- Staff and admin may add internal notes. Returns the message id.
create or replace function private.add_case_message(p_actor uuid, p_case uuid, p_body text, p_visibility text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_cap text; v_status text; v_id uuid;
begin
  if p_visibility not in ('student','internal') then raise exception 'BAD_VISIBILITY' using errcode = 'P0001'; end if;
  v_cap := private.case_actor(p_actor, p_case);
  if v_cap is null then raise exception 'FORBIDDEN' using errcode = 'P0001'; end if;
  select status into v_status from public.cases where id = p_case;
  if v_cap = 'student' then
    if p_visibility <> 'student' then raise exception 'FORBIDDEN' using errcode = 'P0001'; end if;
    if v_status = 'closed' then raise exception 'CASE_CLOSED' using errcode = 'P0001'; end if;
  end if;
  insert into public.case_messages (case_id, sender_id, sender_role, body, visibility)
  values (p_case, p_actor, case when v_cap = 'staff' then (select c.owner_role from public.cases c where c.id = p_case) else v_cap end, p_body, p_visibility)
  returning id into v_id;
  insert into public.case_events (case_id, actor_id, actor_role, event_type, visibility)
  values (p_case, p_actor, case when v_cap = 'staff' then (select c.owner_role from public.cases c where c.id = p_case) else v_cap end, 'message', p_visibility);
  update public.cases set updated_at = now() where id = p_case;
  if v_cap <> 'student' then perform private.write_audit(p_actor, 'case.message', p_case::text, jsonb_build_object('visibility', p_visibility)); end if;
  return v_id;
end $$;

-- Staff or admin moves a case along. Optimistic version check. The reason stays internal.
create or replace function private.transition_case(p_actor uuid, p_case uuid, p_to text, p_reason text, p_expected_version int)
returns int language plpgsql security definer set search_path = '' as $$
declare c public.cases%rowtype; v_cap text; v_role text; v_ok boolean;
begin
  v_cap := private.case_actor(p_actor, p_case);
  if v_cap is null or v_cap = 'student' then raise exception 'FORBIDDEN' using errcode = 'P0001'; end if;
  select * into c from public.cases where id = p_case for update;
  if c.version <> p_expected_version then raise exception 'VERSION_CONFLICT' using errcode = 'P0001'; end if;
  v_ok := case c.status
    when 'open' then p_to in ('triage','in_progress','resolved','closed')
    when 'triage' then p_to in ('in_progress','awaiting_student','resolved','closed')
    when 'in_progress' then p_to in ('awaiting_student','resolved','closed')
    when 'awaiting_student' then p_to in ('in_progress','resolved','closed')
    when 'resolved' then p_to in ('in_progress','closed')
    else false end;
  if not v_ok then raise exception 'BAD_TRANSITION' using errcode = 'P0001'; end if;
  update public.cases set status = p_to, version = version + 1, closed_at = case when p_to = 'closed' then now() else null end where id = p_case;
  v_role := case when v_cap = 'admin' then 'admin' else c.owner_role end;
  insert into public.case_events (case_id, actor_id, actor_role, event_type, from_status, to_status, visibility)
  values (p_case, p_actor, v_role, 'status_changed', c.status, p_to, 'student');
  if p_reason is not null and char_length(trim(p_reason)) > 0 then
    insert into public.case_events (case_id, actor_id, actor_role, event_type, reason, visibility)
    values (p_case, p_actor, v_role, 'status_reason', left(p_reason, 300), 'internal');
  end if;
  perform private.write_audit(p_actor, 'case.transition', p_case::text, jsonb_build_object('from', c.status, 'to', p_to));
  return c.version + 1;
end $$;

-- Claim or hand over a case. Assignee must be active staff in scope. Once owned, only the owner or an admin may reassign.
create or replace function private.assign_case(p_actor uuid, p_case uuid, p_assignee uuid, p_expected_version int)
returns int language plpgsql security definer set search_path = '' as $$
declare c public.cases%rowtype; v_cap text; v_role text;
begin
  v_cap := private.case_actor(p_actor, p_case);
  if v_cap is null or v_cap = 'student' then raise exception 'FORBIDDEN' using errcode = 'P0001'; end if;
  select * into c from public.cases where id = p_case for update;
  if c.version <> p_expected_version then raise exception 'VERSION_CONFLICT' using errcode = 'P0001'; end if;
  if c.status = 'closed' then raise exception 'CASE_CLOSED' using errcode = 'P0001'; end if;
  if v_cap = 'staff' and c.owner_user_id is not null and c.owner_user_id <> p_actor then raise exception 'FORBIDDEN' using errcode = 'P0001'; end if;
  if p_assignee is not null and not private.staff_in_scope(p_assignee, c.owner_role, c.office_id) then raise exception 'ASSIGNEE_OUT_OF_SCOPE' using errcode = 'P0001'; end if;
  update public.cases set owner_user_id = p_assignee, version = version + 1 where id = p_case;
  v_role := case when v_cap = 'admin' then 'admin' else c.owner_role end;
  insert into public.case_events (case_id, actor_id, actor_role, event_type, visibility)
  values (p_case, p_actor, v_role, case when p_assignee is null then 'unassigned' else 'assigned' end, 'internal');
  perform private.write_audit(p_actor, 'case.assign', p_case::text, jsonb_build_object('assignee', p_assignee));
  return c.version + 1;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Appointments
-- ---------------------------------------------------------------------------------------------
-- A request holds one place in the slot. It is not a confirmation until staff confirm it.
-- The slot row is locked, so two students can never take the last place together.
create or replace function private.book_appointment(
  p_student uuid, p_type text, p_slot uuid, p_topic text, p_summary text, p_key text)
returns table (out_appointment_id uuid, out_case_id uuid, out_public_ref text, out_status text, out_replayed boolean)
language plpgsql security definer set search_path = '' as $$
declare t public.appointment_types%rowtype; s public.appointment_slots%rowtype;
        v_app uuid; v_case uuid; v_ref text; v_status text;
begin
  if p_key is null or char_length(p_key) < 8 then raise exception 'IDEMPOTENCY_KEY_REQUIRED' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_student::text, 7));
  select a.id, a.case_id, c.public_ref, a.status into v_app, v_case, v_ref, v_status
    from public.appointments a join public.cases c on c.id = a.case_id
    where a.student_id = p_student and a.idempotency_key = p_key;
  if found then return query select v_app, v_case, v_ref, v_status, true; return; end if;
  if not private.student_active(p_student) then raise exception 'ACCOUNT_DISABLED' using errcode = 'P0001'; end if;
  if (select count(*) from public.appointments a where a.student_id = p_student and a.status in ('requested','confirmed')) >= 3 then
    raise exception 'TOO_MANY_ACTIVE' using errcode = 'P0001';
  end if;
  select * into t from public.appointment_types where id = p_type and active;
  if not found then raise exception 'TYPE_NOT_FOUND' using errcode = 'P0001'; end if;
  select * into s from public.appointment_slots where id = p_slot for update;
  if not found or s.appointment_type_id <> p_type then raise exception 'SLOT_NOT_FOUND' using errcode = 'P0001'; end if;
  if s.status <> 'open' or s.starts_at < now() + make_interval(mins => t.lead_time_min) then raise exception 'SLOT_UNAVAILABLE' using errcode = 'P0001'; end if;
  if s.reserved_count >= s.capacity then raise exception 'SLOT_FULL' using errcode = 'P0001'; end if;
  if exists (select 1 from public.appointments a where a.student_id = p_student and a.slot_id = p_slot and a.status in ('requested','confirmed')) then
    raise exception 'ALREADY_BOOKED' using errcode = 'P0001';
  end if;
  insert into public.cases (student_id, case_type, category, subject, owner_role, owner_user_id, office_id)
  values (p_student, 'appointment', p_type, p_topic, t.destination_role, s.staff_user_id, t.office_id)
  returning id, public_ref into v_case, v_ref;
  insert into public.appointments (case_id, student_id, appointment_type_id, slot_id, topic, summary, idempotency_key)
  values (v_case, p_student, p_type, p_slot, p_topic, p_summary, p_key) returning id into v_app;
  update public.appointment_slots set reserved_count = reserved_count + 1, version = version + 1 where id = p_slot;
  insert into public.case_events (case_id, actor_id, actor_role, event_type, to_status, visibility)
  values (v_case, p_student, 'student', 'appointment_requested', 'requested', 'student');
  return query select v_app, v_case, v_ref, 'requested'::text, false;
end $$;

-- confirm, decline, cancel, reschedule, complete, no_show. The actor's capacity is worked out here, never passed in.
-- Reasons on decline, cancel and reschedule are written for the student and shown to them.
create or replace function private.transition_appointment(
  p_actor uuid, p_appointment uuid, p_action text, p_expected_version int,
  p_reason text default null, p_new_slot uuid default null)
returns table (out_status text, out_version int)
language plpgsql security definer set search_path = '' as $$
declare a public.appointments%rowtype; t public.appointment_types%rowtype; cur public.appointment_slots%rowtype; nxt public.appointment_slots%rowtype;
        v_cap text; v_role text; v_to text; v_release boolean := false;
begin
  select * into a from public.appointments where id = p_appointment for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  select * into t from public.appointment_types where id = a.appointment_type_id;
  if a.student_id = p_actor then v_cap := 'student';
  elsif private.is_admin_user(p_actor) then v_cap := 'admin';
  elsif private.staff_in_scope(p_actor, t.destination_role, t.office_id) then v_cap := 'staff';
  else raise exception 'FORBIDDEN' using errcode = 'P0001'; end if;
  if a.version <> p_expected_version then raise exception 'VERSION_CONFLICT' using errcode = 'P0001'; end if;
  if v_cap = 'student' and p_action <> 'cancel' then raise exception 'FORBIDDEN' using errcode = 'P0001'; end if;

  if a.slot_id is not null then select * into cur from public.appointment_slots where id = a.slot_id; end if;

  if p_action = 'confirm' then
    if a.status <> 'requested' then raise exception 'BAD_TRANSITION' using errcode = 'P0001'; end if;
    v_to := 'confirmed';
  elsif p_action = 'decline' then
    if a.status <> 'requested' then raise exception 'BAD_TRANSITION' using errcode = 'P0001'; end if;
    v_to := 'declined'; v_release := true;
  elsif p_action = 'cancel' then
    if a.status not in ('requested','confirmed') then raise exception 'BAD_TRANSITION' using errcode = 'P0001'; end if;
    if v_cap = 'student' and cur.id is not null and cur.starts_at <= now() then raise exception 'TOO_LATE' using errcode = 'P0001'; end if;
    v_to := 'cancelled'; v_release := true;
  elsif p_action = 'complete' or p_action = 'no_show' then
    if a.status <> 'confirmed' then raise exception 'BAD_TRANSITION' using errcode = 'P0001'; end if;
    if cur.id is not null and cur.starts_at > now() then raise exception 'NOT_STARTED' using errcode = 'P0001'; end if;
    v_to := case when p_action = 'complete' then 'completed' else 'no_show' end;
  elsif p_action = 'reschedule' then
    if a.status not in ('requested','confirmed') then raise exception 'BAD_TRANSITION' using errcode = 'P0001'; end if;
    if p_new_slot is null or p_new_slot = a.slot_id then raise exception 'SLOT_NOT_FOUND' using errcode = 'P0001'; end if;
    -- lock both slots in id order so two reschedules cannot deadlock
    perform 1 from public.appointment_slots where id in (p_new_slot, a.slot_id) order by id for update;
    select * into nxt from public.appointment_slots where id = p_new_slot;
    if not found or nxt.appointment_type_id <> a.appointment_type_id then raise exception 'SLOT_NOT_FOUND' using errcode = 'P0001'; end if;
    if nxt.status <> 'open' or nxt.starts_at < now() + make_interval(mins => t.lead_time_min) then raise exception 'SLOT_UNAVAILABLE' using errcode = 'P0001'; end if;
    if nxt.reserved_count >= nxt.capacity then raise exception 'SLOT_FULL' using errcode = 'P0001'; end if;
    v_to := a.status;
  else
    raise exception 'BAD_ACTION' using errcode = 'P0001';
  end if;

  if v_release and a.slot_id is not null then
    update public.appointment_slots set reserved_count = greatest(reserved_count - 1, 0), version = version + 1 where id = a.slot_id;
  end if;
  if p_action = 'reschedule' then
    update public.appointment_slots set reserved_count = greatest(reserved_count - 1, 0), version = version + 1 where id = a.slot_id;
    update public.appointment_slots set reserved_count = reserved_count + 1, version = version + 1 where id = p_new_slot;
  end if;

  update public.appointments set
    status = v_to, version = version + 1,
    slot_id = case when p_action = 'reschedule' then p_new_slot else slot_id end,
    confirmed_at = case when p_action = 'confirm' then now() else confirmed_at end,
    confirmed_by = case when p_action = 'confirm' then p_actor else confirmed_by end
  where id = p_appointment;

  update public.cases set
    status = case when p_action in ('confirm','reschedule') then 'in_progress' else 'closed' end,
    closed_at = case when p_action in ('confirm','reschedule') then null else now() end,
    version = version + 1
  where id = a.case_id;

  v_role := case when v_cap = 'staff' then t.destination_role else v_cap end;
  insert into public.case_events (case_id, actor_id, actor_role, event_type, from_status, to_status, reason, visibility)
  values (a.case_id, p_actor, v_role, 'appointment_' || p_action, a.status, v_to, left(p_reason, 300), 'student');
  if v_cap <> 'student' then
    perform private.write_audit(p_actor, 'appointment.' || p_action, p_appointment::text, jsonb_build_object('from', a.status, 'to', v_to));
  end if;
  return query select v_to, a.version + 1;
end $$;

-- Creates slots for one type over the next p_days days, on weekdays, at the given Kuala Lumpur local times.
create or replace function private.generate_slots(p_type text, p_staff uuid, p_from date, p_days int, p_times time[], p_capacity int default 1)
returns int language plpgsql security definer set search_path = '' as $$
declare d date; tm time; v_dur int; v_n int := 0; v_start timestamptz;
begin
  select duration_min into v_dur from public.appointment_types where id = p_type;
  if v_dur is null then raise exception 'TYPE_NOT_FOUND' using errcode = 'P0001'; end if;
  for i in 0..greatest(p_days, 0) - 1 loop
    d := p_from + i;
    continue when extract(isodow from d) in (6, 7);
    foreach tm in array p_times loop
      v_start := (d + tm) at time zone 'Asia/Kuala_Lumpur';
      insert into public.appointment_slots (appointment_type_id, staff_user_id, starts_at, ends_at, capacity)
      values (p_type, p_staff, v_start, v_start + make_interval(mins => v_dur), p_capacity)
      on conflict do nothing;
      if found then v_n := v_n + 1; end if;
    end loop;
  end loop;
  return v_n;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'private.is_admin_user(uuid)','private.staff_in_scope(uuid,text,text)','private.case_actor(uuid,uuid)','private.student_active(uuid)',
    'private.open_case(uuid,text,text,text,text,text,text,text)','private.add_case_message(uuid,uuid,text,text)',
    'private.transition_case(uuid,uuid,text,text,int)','private.assign_case(uuid,uuid,uuid,int)',
    'private.book_appointment(uuid,text,uuid,text,text,text)','private.transition_appointment(uuid,uuid,text,int,text,uuid)',
    'private.generate_slots(text,uuid,date,int,time[],int)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- Starter appointment types. Titles are plain descriptions, not official service names, and the
-- offices they point at are still marked "to confirm". Staff or admin can edit or deactivate them.
insert into public.appointment_types (id, destination_role, office_id, title, duration_min, lead_time_min) values
  ('mjiit-office-visit', 'utm_staff', 'mjiit-office', 'MJIIT office visit for student pass questions', 15, 120),
  ('iss-guidance-chat', 'iss', null, 'Guidance chat with the student society', 20, 60)
on conflict (id) do nothing;
