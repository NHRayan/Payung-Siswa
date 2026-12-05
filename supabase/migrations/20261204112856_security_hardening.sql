-- Author: Nahid Hasan Rayan (NHR)
-- Payung Siswa: forward-only security hardening.
-- Requires the original 0008_cases_appointments.sql.

DO $acl$
BEGIN
  IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated';
  END IF;
END
$acl$;

-- Make case messages append-only.
drop trigger if exists case_messages_no_update on public.case_messages;
drop trigger if exists case_messages_no_change on public.case_messages;
create trigger case_messages_no_change
before update or delete on public.case_messages
for each row execute function private.history_append_only();

-- Require active profiles for student Data API reads.
drop policy if exists own_select on public.cases;
create policy own_select on public.cases
for select to authenticated
using (student_id = (select auth.uid()) and public.profile_active());

drop policy if exists own_select on public.appointments;
create policy own_select on public.appointments
for select to authenticated
using (student_id = (select auth.uid()) and public.profile_active());

drop policy if exists own_visible_select on public.case_events;
create policy own_visible_select on public.case_events
for select to authenticated
using (visibility = 'student' and public.profile_active()
and exists (
  select 1 from public.cases c
  where c.id = case_id and c.student_id = (select auth.uid())
));

drop policy if exists own_visible_select on public.case_messages;
create policy own_visible_select on public.case_messages
for select to authenticated
using (visibility = 'student' and public.profile_active()
and exists (
  select 1 from public.cases c
  where c.id = case_id and c.student_id = (select auth.uid())
));
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admins a
    where a.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and not p.disabled
  )
  and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
$$;

create or replace function private.is_admin_user(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user is not null
    and exists (select 1 from public.profiles p where p.id = p_user and not p.disabled)
    and exists (select 1 from public.admins a where a.user_id = p_user)
$$;

create or replace function private.staff_in_scope(p_user uuid, p_role text, p_office text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user is not null
    and exists (select 1 from public.profiles p where p.id = p_user and not p.disabled)
    and exists (
      select 1 from public.staff_roles s
      where s.user_id = p_user and s.role = p_role and s.status = 'active'
        and (s.office_id is null or p_office is null or s.office_id = p_office))
$$;

create or replace function private.case_actor(p_actor uuid, p_case uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare c public.cases%rowtype;
begin
  if p_actor is null then return null; end if;
  select * into c from public.cases where id = p_case;
  if not found then return null; end if;
  if c.student_id = p_actor
     and exists (select 1 from public.profiles p where p.id = p_actor and not p.disabled)
  then return 'student'; end if;
  if private.is_admin_user(p_actor) then return 'admin'; end if;
  if private.staff_in_scope(p_actor, c.owner_role, c.office_id)
     and (c.sensitivity = 'standard' or c.owner_user_id is null or c.owner_user_id = p_actor) then return 'staff'; end if;
  return null;
end $$;

create or replace function private.open_case(
  p_student uuid, p_type text, p_category text, p_subject text, p_body text,
  p_owner_role text, p_office text, p_key text)
returns table (out_case_id uuid, out_public_ref text, out_replayed boolean)
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_ref text; v_sens text;
begin
  if p_key is null or char_length(p_key) < 8 then raise exception 'IDEMPOTENCY_KEY_REQUIRED' using errcode = 'P0001'; end if;
  if p_type not in ('enquiry','service_request','ai_escalation','complaint','referral') then raise exception 'BAD_CASE_TYPE' using errcode = 'P0001'; end if;
  if not private.student_active(p_student) then raise exception 'ACCOUNT_DISABLED' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_student::text, 11));
  select c.id, c.public_ref into v_id, v_ref from public.cases c where c.student_id = p_student and c.idempotency_key = p_key;
  if found then return query select v_id, v_ref, true; return; end if;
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

create or replace function private.transition_case(p_actor uuid, p_case uuid, p_to text, p_reason text, p_expected_version int)
returns int language plpgsql security definer set search_path = '' as $$
declare c public.cases%rowtype; v_cap text; v_role text; v_ok boolean;
begin
  v_cap := private.case_actor(p_actor, p_case);
  if v_cap is null or v_cap = 'student' then raise exception 'FORBIDDEN' using errcode = 'P0001'; end if;
  select * into c from public.cases where id = p_case for update;
  if c.version <> p_expected_version then raise exception 'VERSION_CONFLICT' using errcode = 'P0001'; end if;
  if c.case_type = 'appointment' then
    raise exception 'APPOINTMENT_WORKFLOW_REQUIRED' using errcode = 'P0001';
  end if;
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

create or replace function private.book_appointment(
  p_student uuid, p_type text, p_slot uuid, p_topic text, p_summary text, p_key text)
returns table (out_appointment_id uuid, out_case_id uuid, out_public_ref text, out_status text, out_replayed boolean)
language plpgsql security definer set search_path = '' as $$
declare t public.appointment_types%rowtype; s public.appointment_slots%rowtype;
        v_app uuid; v_case uuid; v_ref text; v_status text;
begin
  if p_key is null or char_length(p_key) < 8 then raise exception 'IDEMPOTENCY_KEY_REQUIRED' using errcode = 'P0001'; end if;
  if not private.student_active(p_student) then raise exception 'ACCOUNT_DISABLED' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_student::text, 7));
  select a.id, a.case_id, c.public_ref, a.status into v_app, v_case, v_ref, v_status
    from public.appointments a join public.cases c on c.id = a.case_id
    where a.student_id = p_student and a.idempotency_key = p_key;
  if found then return query select v_app, v_case, v_ref, v_status, true; return; end if;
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
  if a.student_id = p_actor then
    if not private.student_active(p_actor) then
      raise exception 'ACCOUNT_DISABLED' using errcode = 'P0001';
    end if;
    v_cap := 'student';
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
