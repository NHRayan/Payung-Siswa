-- Author: Nahid Hasan Rayan (NHR)
-- 0008: staff roles, cases, appointments. Isolation, scope, booking rules and audit.
begin;
select * from no_plan();

create temp table res (k text primary key, v text);
grant all on res to public;

-- Students a, b, c, d. Staff: s1 utm at mjiit-office, s2 iss, s3 utm at another office, s4 utm supervisor (all offices), s5 utm at mjiit-office.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000005a0', 'a@example.test'), ('00000000-0000-0000-0000-0000000005b0', 'b@example.test'),
  ('00000000-0000-0000-0000-0000000005c0', 'c@example.test'), ('00000000-0000-0000-0000-0000000005d0', 'd@example.test'),
  ('00000000-0000-0000-0000-0000000006a1', 's1@example.test'), ('00000000-0000-0000-0000-0000000006a2', 's2@example.test'),
  ('00000000-0000-0000-0000-0000000006a3', 's3@example.test'), ('00000000-0000-0000-0000-0000000006a4', 's4@example.test'),
  ('00000000-0000-0000-0000-0000000006a5', 's5@example.test'), ('00000000-0000-0000-0000-0000000006ad', 'admin@example.test');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000006ad');
insert into public.staff_roles (user_id, role, office_id) values
  ('00000000-0000-0000-0000-0000000006a1', 'utm_staff', 'mjiit-office'),
  ('00000000-0000-0000-0000-0000000006a2', 'iss', null),
  ('00000000-0000-0000-0000-0000000006a3', 'utm_staff', 'intl-student-support'),
  ('00000000-0000-0000-0000-0000000006a4', 'utm_staff', null),
  ('00000000-0000-0000-0000-0000000006a5', 'utm_staff', 'mjiit-office');

-- structure
select has_table('public', 'cases', 'cases exists');
select has_table('public', 'appointments', 'appointments exists');
select has_table('public', 'appointment_slots', 'appointment_slots exists');
select is((select count(*)::int from public.appointment_types), 2, 'two starter appointment types are seeded');
select is(private.generate_slots('mjiit-office-visit', null, current_date + 1, 14, array['10:00','14:00']::time[], 1) > 0, true, 'slots are generated');
select is((select count(*)::int from public.appointment_slots where extract(isodow from starts_at at time zone 'Asia/Kuala_Lumpur') in (6,7)), 0, 'no weekend slots');
select is(private.generate_slots('mjiit-office-visit', null, current_date + 1, 14, array['10:00','14:00']::time[], 1), 0, 'generating the same slots twice adds nothing');

-- slots used below (fixed, in the future)
insert into public.appointment_slots (id, appointment_type_id, staff_user_id, starts_at, ends_at, capacity) values
  ('11111111-1111-1111-1111-111111111111', 'mjiit-office-visit', null, now() + interval '3 days', now() + interval '3 days 15 minutes', 1),
  ('22222222-2222-2222-2222-222222222222', 'mjiit-office-visit', null, now() + interval '4 days', now() + interval '4 days 15 minutes', 2),
  ('33333333-3333-3333-3333-333333333333', 'mjiit-office-visit', null, now() + interval '30 minutes', now() + interval '45 minutes', 1),
  ('44444444-4444-4444-4444-444444444444', 'iss-guidance-chat', null, now() + interval '5 days', now() + interval '5 days 20 minutes', 1),
  ('55555555-5555-5555-5555-555555555555', 'mjiit-office-visit', null, now() + interval '6 days', now() + interval '6 days 15 minutes', 1);

-- booking
create temp table bk as select * from private.book_appointment('00000000-0000-0000-0000-0000000005a0', 'mjiit-office-visit', '11111111-1111-1111-1111-111111111111', 'Student pass', 'Need to ask about my renewal', 'key-aaaaaaaa-1');
select is((select out_status from bk), 'requested', 'a booking starts as requested, not confirmed');
select matches((select out_public_ref from bk), '^PS-[0-9A-F]{5}-[0-9A-F]{5}$', 'the ticket reference is opaque');
select is((select reserved_count from public.appointment_slots where id = '11111111-1111-1111-1111-111111111111'), 1, 'the slot holds one place');
select is((select out_replayed from private.book_appointment('00000000-0000-0000-0000-0000000005a0', 'mjiit-office-visit', '11111111-1111-1111-1111-111111111111', 'Student pass', null, 'key-aaaaaaaa-1')), true, 'the same key replays');
select is((select count(*)::int from public.appointments), 1, 'a replay creates nothing new');
select is((select reserved_count from public.appointment_slots where id = '11111111-1111-1111-1111-111111111111'), 1, 'a replay does not take a second place');
select throws_ok($$select * from private.book_appointment('00000000-0000-0000-0000-0000000005b0', 'mjiit-office-visit', '11111111-1111-1111-1111-111111111111', 'x', null, 'key-bbbbbbbb-1')$$, 'P0001', 'SLOT_FULL', 'the last place goes to one student only');
select throws_ok($$select * from private.book_appointment('00000000-0000-0000-0000-0000000005b0', 'mjiit-office-visit', '33333333-3333-3333-3333-333333333333', 'x', null, 'key-bbbbbbbb-2')$$, 'P0001', 'SLOT_UNAVAILABLE', 'a slot inside the lead time is refused');
select throws_ok($$select * from private.book_appointment('00000000-0000-0000-0000-0000000005b0', 'mjiit-office-visit', '44444444-4444-4444-4444-444444444444', 'x', null, 'key-bbbbbbbb-3')$$, 'P0001', 'SLOT_NOT_FOUND', 'a slot of another type is refused');
select throws_ok($$select * from private.book_appointment('00000000-0000-0000-0000-0000000005b0', 'mjiit-office-visit', '22222222-2222-2222-2222-222222222222', 'x', null, 'short')$$, 'P0001', 'IDEMPOTENCY_KEY_REQUIRED', 'a missing idempotency key is refused');
select throws_ok($$select * from private.book_appointment('00000000-0000-0000-0000-0000000005a0', 'mjiit-office-visit', '11111111-1111-1111-1111-111111111111', 'again', null, 'key-aaaaaaaa-2')$$, 'P0001', 'SLOT_FULL', 'a full slot is refused before the duplicate check');
select is((select count(*)::int from private.book_appointment('00000000-0000-0000-0000-0000000005b0', 'mjiit-office-visit', '22222222-2222-2222-2222-222222222222', 'Visit', null, 'key-bbbbbbbb-4')), 1, 'b takes a place in the two-place slot');
select is((select count(*)::int from private.book_appointment('00000000-0000-0000-0000-0000000005c0', 'mjiit-office-visit', '22222222-2222-2222-2222-222222222222', 'Visit', null, 'key-cccccccc-1')), 1, 'c takes the second place');
select throws_ok($$select * from private.book_appointment('00000000-0000-0000-0000-0000000005d0', 'mjiit-office-visit', '22222222-2222-2222-2222-222222222222', 'Visit', null, 'key-dddddddd-1')$$, 'P0001', 'SLOT_FULL', 'the two-place slot stops at two');
select throws_ok($$select * from private.book_appointment('00000000-0000-0000-0000-0000000005b0', 'mjiit-office-visit', '22222222-2222-2222-2222-222222222222', 'Visit', null, 'key-bbbbbbbb-5')$$, 'P0001', 'SLOT_FULL', 'b cannot take a full slot twice');

-- who may act
create temp table ap as select id, version from public.appointments where student_id = '00000000-0000-0000-0000-0000000005a0';
select throws_ok($$select * from private.transition_appointment('00000000-0000-0000-0000-0000000005b0', (select id from ap), 'cancel', 1)$$, 'P0001', 'FORBIDDEN', 'another student cannot cancel it');
select throws_ok($$select * from private.transition_appointment('00000000-0000-0000-0000-0000000005a0', (select id from ap), 'confirm', 1)$$, 'P0001', 'FORBIDDEN', 'a student cannot confirm their own request');
select throws_ok($$select * from private.transition_appointment('00000000-0000-0000-0000-0000000006a2', (select id from ap), 'confirm', 1)$$, 'P0001', 'FORBIDDEN', 'ISS staff cannot confirm a UTM appointment');
select throws_ok($$select * from private.transition_appointment('00000000-0000-0000-0000-0000000006a3', (select id from ap), 'confirm', 1)$$, 'P0001', 'FORBIDDEN', 'UTM staff of another office cannot confirm it');
select throws_ok($$select * from private.transition_appointment('00000000-0000-0000-0000-0000000006a1', (select id from ap), 'confirm', 7)$$, 'P0001', 'VERSION_CONFLICT', 'a stale version is refused');
select is((select out_status from private.transition_appointment('00000000-0000-0000-0000-0000000006a1', (select id from ap), 'confirm', 1)), 'confirmed', 'scoped UTM staff confirm');
select is((select confirmed_by from public.appointments where id = (select id from ap)), '00000000-0000-0000-0000-0000000006a1'::uuid, 'the confirming staff member is recorded');
select throws_ok($$select * from private.transition_appointment('00000000-0000-0000-0000-0000000006a1', (select id from ap), 'confirm', 2)$$, 'P0001', 'BAD_TRANSITION', 'confirming twice is refused');
select throws_ok($$select * from private.transition_appointment('00000000-0000-0000-0000-0000000006a1', (select id from ap), 'complete', 2)$$, 'P0001', 'NOT_STARTED', 'an appointment cannot be completed before it starts');
select throws_ok($$select * from private.transition_appointment('00000000-0000-0000-0000-0000000006a1', (select id from ap), 'explode', 2)$$, 'P0001', 'BAD_ACTION', 'an unknown action is refused');
select is((select out_status from private.transition_appointment('00000000-0000-0000-0000-0000000006a4', (select id from ap), 'reschedule', 2, 'Office closed that day', '55555555-5555-5555-5555-555555555555')), 'confirmed', 'a supervisor can reschedule');
select is((select reserved_count from public.appointment_slots where id = '11111111-1111-1111-1111-111111111111'), 0, 'rescheduling frees the old place');
select is((select reserved_count from public.appointment_slots where id = '55555555-5555-5555-5555-555555555555'), 1, 'rescheduling takes the new place');
select throws_ok($$select * from private.transition_appointment('00000000-0000-0000-0000-0000000006a1', (select id from ap), 'reschedule', 3, null, '33333333-3333-3333-3333-333333333333')$$, 'P0001', 'SLOT_UNAVAILABLE', 'rescheduling into a slot inside the lead time is refused');

-- complete and no-show after the start time
update public.appointment_slots set starts_at = now() - interval '2 hours', ends_at = now() - interval '105 minutes' where id = '55555555-5555-5555-5555-555555555555';
select throws_ok($$select * from private.transition_appointment('00000000-0000-0000-0000-0000000005a0', (select id from ap), 'cancel', 3)$$, 'P0001', 'TOO_LATE', 'a student cannot cancel after the start time');
select is((select out_status from private.transition_appointment('00000000-0000-0000-0000-0000000006a5', (select id from ap), 'complete', 3)), 'completed', 'staff complete it after it started');
select is((select status from public.cases where id = (select out_case_id from bk)), 'closed', 'the case closes with the appointment');

-- decline releases the place, student cancel releases the place
create temp table apb as select id, version from public.appointments where student_id = '00000000-0000-0000-0000-0000000005b0';
select is((select out_status from private.transition_appointment('00000000-0000-0000-0000-0000000006a1', (select id from apb), 'decline', 1, 'Please book a later time')), 'declined', 'staff decline a request');
select is((select reserved_count from public.appointment_slots where id = '22222222-2222-2222-2222-222222222222'), 1, 'declining frees the place');
create temp table apc as select id, version from public.appointments where student_id = '00000000-0000-0000-0000-0000000005c0';
select is((select out_status from private.transition_appointment('00000000-0000-0000-0000-0000000005c0', (select id from apc), 'cancel', 1)), 'cancelled', 'a student cancels their own request');
select is((select reserved_count from public.appointment_slots where id = '22222222-2222-2222-2222-222222222222'), 0, 'cancelling frees the place');
select is((select count(*)::int from public.audit_logs where action like 'appointment.%'), 4, 'every staff action on an appointment is audited, student cancels are not');

-- at most three active requests per student
insert into public.appointment_slots (appointment_type_id, starts_at, ends_at) select 'mjiit-office-visit', now() + (n || ' days')::interval + interval '8 hours', now() + (n || ' days')::interval + interval '8 hours 15 minutes' from generate_series(10, 14) n;
select is((select count(*)::int from private.book_appointment('00000000-0000-0000-0000-0000000005d0', 'mjiit-office-visit', (select id from public.appointment_slots where starts_at > now() + interval '9 days' order by starts_at offset 0 limit 1), 'x', null, 'key-dddddddd-1')), 1, 'active request 1 of 3 is allowed');
select is((select count(*)::int from private.book_appointment('00000000-0000-0000-0000-0000000005d0', 'mjiit-office-visit', (select id from public.appointment_slots where starts_at > now() + interval '9 days' order by starts_at offset 1 limit 1), 'x', null, 'key-dddddddd-2')), 1, 'active request 2 of 3 is allowed');
select is((select count(*)::int from private.book_appointment('00000000-0000-0000-0000-0000000005d0', 'mjiit-office-visit', (select id from public.appointment_slots where starts_at > now() + interval '9 days' order by starts_at offset 2 limit 1), 'x', null, 'key-dddddddd-3')), 1, 'active request 3 of 3 is allowed');
select throws_ok($$select * from private.book_appointment('00000000-0000-0000-0000-0000000005d0', 'mjiit-office-visit', (select id from public.appointment_slots where starts_at > now() + interval '9 days' order by starts_at desc limit 1), 'x', null, 'key-dddddddd-9')$$, 'P0001', 'TOO_MANY_ACTIVE', 'a fourth active request is refused');

-- cases
create temp table c1 as select * from private.open_case('00000000-0000-0000-0000-0000000005a0', 'enquiry', 'visa', 'Question about fees', 'How much is the fine?', 'utm_staff', 'mjiit-office', 'case-aaaaaaaa-1');
grant select on c1 to public;
select is((select out_replayed from private.open_case('00000000-0000-0000-0000-0000000005a0', 'enquiry', 'visa', 'Question about fees', 'How much is the fine?', 'utm_staff', 'mjiit-office', 'case-aaaaaaaa-1')), true, 'opening a case twice with the same key returns the first');
create temp table cx as select * from private.open_case('00000000-0000-0000-0000-0000000005a0', 'complaint', 'service', 'Delay at the office', 'I waited three weeks.', 'utm_staff', 'mjiit-office', 'case-aaaaaaaa-2');
select is((select sensitivity from public.cases where id = (select out_case_id from cx)), 'restricted', 'a complaint is always restricted');
select throws_ok($$select * from private.open_case('00000000-0000-0000-0000-0000000005a0', 'appointment', null, 'x', null, 'utm_staff', null, 'case-aaaaaaaa-3')$$, 'P0001', 'BAD_CASE_TYPE', 'an appointment case cannot be opened directly');
select throws_ok($$select * from private.add_case_message('00000000-0000-0000-0000-0000000005b0', (select out_case_id from c1), 'hello', 'student')$$, 'P0001', 'FORBIDDEN', 'another student cannot write on the case');
select throws_ok($$select * from private.add_case_message('00000000-0000-0000-0000-0000000005a0', (select out_case_id from c1), 'secret', 'internal')$$, 'P0001', 'FORBIDDEN', 'a student cannot write an internal note');
select throws_ok($$select * from private.add_case_message('00000000-0000-0000-0000-0000000006a2', (select out_case_id from c1), 'hello', 'student')$$, 'P0001', 'FORBIDDEN', 'ISS staff cannot reach a UTM case');
select throws_ok($$select * from private.add_case_message('00000000-0000-0000-0000-0000000006a3', (select out_case_id from c1), 'hello', 'student')$$, 'P0001', 'FORBIDDEN', 'staff of another office cannot reach the case');
select isnt((select private.add_case_message('00000000-0000-0000-0000-0000000006a1', (select out_case_id from c1), 'Internal: check EMGS', 'internal')), null, 'scoped staff add an internal note');
select isnt((select private.add_case_message('00000000-0000-0000-0000-0000000006a1', (select out_case_id from c1), 'The fine depends on the band.', 'student')), null, 'scoped staff reply to the student');

-- claiming and restricted access
select is((select private.assign_case('00000000-0000-0000-0000-0000000006a1', (select out_case_id from cx), '00000000-0000-0000-0000-0000000006a1', 1)), 2, 'staff claim a restricted case');
select throws_ok($$select private.add_case_message('00000000-0000-0000-0000-0000000006a5', (select out_case_id from cx), 'peeking', 'internal')$$, 'P0001', 'FORBIDDEN', 'other staff cannot touch an owned restricted complaint');
select isnt((select private.add_case_message('00000000-0000-0000-0000-0000000006ad', (select out_case_id from cx), 'Admin oversight note', 'internal')), null, 'an admin can reach a restricted complaint');
select throws_ok($$select private.assign_case('00000000-0000-0000-0000-0000000006a5', (select out_case_id from c1), '00000000-0000-0000-0000-0000000006a2', 1)$$, 'P0001', 'ASSIGNEE_OUT_OF_SCOPE', 'a case cannot be handed to staff outside its scope');

-- status changes
select throws_ok($$select private.transition_case('00000000-0000-0000-0000-0000000005a0', (select out_case_id from c1), 'closed', null, 1)$$, 'P0001', 'FORBIDDEN', 'a student cannot change case status');
select throws_ok($$select private.transition_case('00000000-0000-0000-0000-0000000006a1', (select out_case_id from c1), 'closed', null, 5)$$, 'P0001', 'VERSION_CONFLICT', 'a stale case version is refused');
select throws_ok($$select private.transition_case('00000000-0000-0000-0000-0000000006a1', (select out_case_id from c1), 'awaiting_student', null, 1)$$, 'P0001', 'BAD_TRANSITION', 'open cannot jump to awaiting_student');
select is((select private.transition_case('00000000-0000-0000-0000-0000000006a1', (select out_case_id from c1), 'triage', 'Needs EMGS check', 1)), 2, 'staff triage a case');
select is((select private.transition_case('00000000-0000-0000-0000-0000000006a1', (select out_case_id from c1), 'closed', null, 2)), 3, 'staff close a case');
select throws_ok($$select private.add_case_message('00000000-0000-0000-0000-0000000005a0', (select out_case_id from c1), 'one more thing', 'student')$$, 'P0001', 'CASE_CLOSED', 'a student cannot write on a closed case');
select throws_ok($$select private.transition_case('00000000-0000-0000-0000-0000000006a1', (select out_case_id from c1), 'open', null, 3)$$, 'P0001', 'BAD_TRANSITION', 'a closed case stays closed');
select throws_ok($$update public.case_events set reason = 'tampered'$$, 'P0001', null, 'case history cannot be edited');
select throws_ok($$delete from public.case_events$$, 'P0001', null, 'case history cannot be deleted');
select throws_ok($$update public.case_messages set body = 'tampered'$$, 'P0001', null, 'case messages cannot be edited');
select throws_ok($$delete from public.case_messages$$, 'P0001', null, 'case messages cannot be deleted');

-- revoked staff lose access at once
update public.staff_roles set status = 'revoked', revoked_at = now() where user_id = '00000000-0000-0000-0000-0000000006a5';
select throws_ok($$select private.add_case_message('00000000-0000-0000-0000-0000000006a5', (select out_case_id from c1), 'hello', 'student')$$, 'P0001', 'FORBIDDEN', 'revoked staff cannot reach any case');
select is(private.case_actor('00000000-0000-0000-0000-0000000005a0', (select out_case_id from c1)), 'student', 'the owner of the case acts as student');
select is(private.case_actor('00000000-0000-0000-0000-0000000006a4', (select out_case_id from cx)), null, 'a supervisor cannot see an owned restricted complaint');

-- what the browser sees
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005a0","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
insert into res select 'a_cases', count(*)::text from public.cases;
insert into res select 'a_appts', count(*)::text from public.appointments;
insert into res select 'a_internal', count(*)::text from public.case_messages where visibility = 'internal';
insert into res select 'a_internal_events', count(*)::text from public.case_events where visibility = 'internal';
insert into res select 'a_visible_msgs', count(*)::text from public.case_messages where case_id = (select out_case_id from c1);
do $$ begin
  begin insert into public.cases (student_id, case_type, subject, owner_role) values ('00000000-0000-0000-0000-0000000005a0', 'enquiry', 'x', 'utm_staff'); insert into res values ('a_insert_case', 'accepted');
  exception when others then insert into res values ('a_insert_case', sqlstate); end;
  begin update public.cases set status = 'closed'; insert into res values ('a_update_case', 'accepted');
  exception when others then insert into res values ('a_update_case', sqlstate); end;
  begin perform private.book_appointment('00000000-0000-0000-0000-0000000005a0', 'mjiit-office-visit', '22222222-2222-2222-2222-222222222222', 'x', null, 'key-hack-0001'); insert into res values ('a_call_book', 'accepted');
  exception when others then insert into res values ('a_call_book', sqlstate); end;
  begin perform 1 from public.staff_roles; insert into res values ('a_read_staff', 'accepted');
  exception when others then insert into res values ('a_read_staff', sqlstate); end;
  begin perform 1 from public.appointment_slots; insert into res values ('a_read_slots', 'accepted');
  exception when others then insert into res values ('a_read_slots', sqlstate); end;
end $$;
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005b0","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
insert into res select 'b_cases', count(*)::text from public.cases;
insert into res select 'b_messages', count(*)::text from public.case_messages;
insert into res select 'b_events', count(*)::text from public.case_events where case_id = (select out_case_id from c1);
reset role;

select is((select v from res where k = 'a_cases'), '3', 'A sees only their own cases (enquiry, complaint, appointment)');
select is((select v from res where k = 'a_appts'), '1', 'A sees only their own appointment');
select is((select v from res where k = 'a_internal'), '0', 'A never sees internal notes');
select is((select v from res where k = 'a_internal_events'), '0', 'A never sees internal events');
select is((select v from res where k = 'a_visible_msgs'), '2', 'A sees the student-visible messages on their case');
select is((select v from res where k = 'a_insert_case'), '42501', 'a browser session cannot insert a case');
select is((select v from res where k = 'a_update_case'), '42501', 'a browser session cannot change a case');
select is((select v from res where k = 'a_call_book'), '42501', 'a browser session cannot call the booking function');
select is((select v from res where k = 'a_read_staff'), '42501', 'a browser session cannot read staff roles');
select is((select v from res where k = 'a_read_slots'), '42501', 'a browser session cannot read slots directly');
select is((select v from res where k = 'b_cases'), '1', 'B sees only their own appointment case');
select is((select v from res where k = 'b_messages'), '0', 'B sees none of the messages on A cases');
select is((select v from res where k = 'b_events'), '0', 'B sees none of the events on A cases');

-- Disabled accounts cannot continue using the new case and appointment workflows.
insert into public.appointment_slots (id, appointment_type_id, starts_at, ends_at, capacity)
values ('66666666-6666-6666-6666-666666666666', 'mjiit-office-visit',
        now() + interval '8 days', now() + interval '8 days 15 minutes', 1);

create temp table disabled_ap as
select * from private.book_appointment(
  '00000000-0000-0000-0000-0000000005a0',
  'mjiit-office-visit',
  '66666666-6666-6666-6666-666666666666',
  'Disabled account test',
  null,
  'disabled-book-key-01'
);

create temp table disabled_case as
select * from private.open_case(
  '00000000-0000-0000-0000-0000000005a0',
  'enquiry', 'visa', 'Disabled account test', 'Test message',
  'utm_staff', null, 'disabled-case-key-01'
);

select throws_ok(
  $$select private.transition_case(
    '00000000-0000-0000-0000-0000000006a1',
    (select out_case_id from disabled_ap),
    'closed', null, 1
  )$$,
  'P0001', 'APPOINTMENT_WORKFLOW_REQUIRED',
  'appointment cases must use the appointment lifecycle'
);

update public.profiles set disabled = true
where id = '00000000-0000-0000-0000-0000000005a0';

select throws_ok(
  $$select * from private.open_case(
    '00000000-0000-0000-0000-0000000005a0',
    'enquiry', 'visa', 'Blocked', 'Blocked',
    'utm_staff', null, 'disabled-case-key-02'
  )$$,
  'P0001', 'ACCOUNT_DISABLED',
  'disabled students cannot open cases'
);

select throws_ok(
  $$select * from private.add_case_message(
    '00000000-0000-0000-0000-0000000005a0',
    (select out_case_id from disabled_case),
    'Blocked message', 'student'
  )$$,
  'P0001', 'FORBIDDEN',
  'disabled students cannot send case messages'
);

select throws_ok(
  $$select * from private.book_appointment(
    '00000000-0000-0000-0000-0000000005a0',
    'mjiit-office-visit',
    '66666666-6666-6666-6666-666666666666',
    'Blocked booking', null, 'disabled-book-key-01'
  )$$,
  'P0001', 'ACCOUNT_DISABLED',
  'disabled students cannot replay or create bookings'
);

select throws_ok(
  $$select * from private.transition_appointment(
    '00000000-0000-0000-0000-0000000005a0',
    (select out_appointment_id from disabled_ap),
    'cancel', 1
  )$$,
  'P0001', 'ACCOUNT_DISABLED',
  'disabled students cannot cancel appointments'
);

update public.profiles set disabled = true
where id = '00000000-0000-0000-0000-0000000006a1';

select is(
  private.staff_in_scope(
    '00000000-0000-0000-0000-0000000006a1',
    'utm_staff', 'mjiit-office'
  ),
  false,
  'disabled staff lose their role scope'
);

select is(
  private.case_actor(
    '00000000-0000-0000-0000-0000000006a1',
    (select out_case_id from c1)
  ),
  null,
  'disabled staff cannot act on cases'
);

update public.profiles set disabled = true
where id = '00000000-0000-0000-0000-0000000006ad';

select is(
  private.is_admin_user('00000000-0000-0000-0000-0000000006ad'),
  false,
  'disabled administrators lose their admin capability'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000005a0","role":"authenticated","aal":"aal1"}',
  true
);
set local role authenticated;

insert into res select 'disabled_cases', count(*)::text from public.cases;
insert into res select 'disabled_appointments', count(*)::text from public.appointments;
insert into res select 'disabled_messages', count(*)::text from public.case_messages;

reset role;

select is((select v from res where k = 'disabled_cases'), '0',
  'disabled students cannot read cases through the Data API');
select is((select v from res where k = 'disabled_appointments'), '0',
  'disabled students cannot read appointments through the Data API');
select is((select v from res where k = 'disabled_messages'), '0',
  'disabled students cannot read messages through the Data API');

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000006ad","role":"authenticated","aal":"aal2"}',
  true
);
set local role authenticated;

insert into res select 'disabled_admin_profiles', count(*)::text from public.profiles;
insert into res select 'disabled_admin_flag', public.is_admin()::text;

reset role;

select is((select v from res where k = 'disabled_admin_profiles'), '1',
  'a disabled administrator retains only self-profile visibility');
select is((select v from res where k = 'disabled_admin_flag'), 'false',
  'a disabled administrator fails the admin capability check');
select * from finish();
rollback;
