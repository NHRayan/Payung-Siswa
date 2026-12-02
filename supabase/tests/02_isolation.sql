-- Author: Nahid Hasan Rayan (NHR)
-- Two user isolation on every user table, plus the journey and obligation constraints.
begin;
select * from no_plan();

create temp table res (k text primary key, v text);
grant all on res to public;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
select is((select count(*)::int from public.profiles), 2, 'profiles are created by the signup trigger');

-- Steps used for journeys
create temp table steps_ok as
  select jsonb_agg(jsonb_build_object('key', k, 'status', 'todo') order by i) as s
  from unnest(array['gather_documents','pay_fees','submit_application','emgs_processing','passport_hand_in',
                    'passport_returned','immigration_stamp','collect_pass','update_records']) with ordinality as u(k, i);
grant all on steps_ok to public;

-- User A
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
insert into public.obligations (type, expiry, label) values ('student_pass', '2027-03-15', 'mine');
insert into public.consents (scope, granted, version) values ('telemetry', true, 'v1');
insert into public.kit_progress (guide_id, step_key) values ('guide-student-pass-renewal', 'check_expiry');
insert into public.journeys (obligation_id, emgs_percent, steps)
  select id, 40, (select s from steps_ok) from public.obligations where label = 'mine';
insert into res select 'a_obligations', count(*)::text from public.obligations;
insert into res select 'a_profile', count(*)::text from public.profiles;

-- constraints
do $$ begin
  begin
    insert into public.journeys (obligation_id, steps)
      select id, (select jsonb_agg(e) from (select e from jsonb_array_elements((select s from steps_ok)) e limit 8) q) from public.obligations where label = 'mine';
    insert into res values ('journey_8_steps', 'accepted');
  exception when others then insert into res values ('journey_8_steps', sqlstate); end;
  begin
    update public.journeys set steps = (select jsonb_agg(e order by (e ->> 'key') desc) from jsonb_array_elements((select s from steps_ok)) e);
    insert into res values ('journey_wrong_order', 'accepted');
  exception when others then insert into res values ('journey_wrong_order', sqlstate); end;
  begin
    update public.journeys set emgs_percent = 101;
    insert into res values ('emgs_101', 'accepted');
  exception when others then insert into res values ('emgs_101', sqlstate); end;
  begin
    insert into public.obligations (type, expiry) values ('passport', '1999-12-31');
    insert into res values ('expiry_1999', 'accepted');
  exception when others then insert into res values ('expiry_1999', sqlstate); end;
  begin
    insert into public.obligations (type, expiry) values ('visa', '2027-01-01');
    insert into res values ('bad_type', 'accepted');
  exception when others then insert into res values ('bad_type', sqlstate); end;
end $$;

-- forged stamps are overwritten
update public.journeys set steps = jsonb_set(jsonb_set(jsonb_set((select s from steps_ok), '{0,status}', '"done"'),
    '{0,doneAt}', '"1999-01-01T00:00:00Z"'), '{0,updatedBy}', '"hacker"');
insert into res select 'stamp_by', steps -> 0 ->> 'updatedBy' from public.journeys;
insert into res select 'stamp_done', (steps -> 0 ->> 'doneAt' <> '1999-01-01T00:00:00Z' and steps -> 0 ->> 'startedAt' is not null)::text from public.journeys;
insert into res select 'stamp_untouched', (steps -> 1 ->> 'doneAt' is null)::text from public.journeys;

-- profile columns
update public.profiles set locale = 'ms';
insert into res select 'locale_changed', locale from public.profiles;
do $$ begin
  begin update public.profiles set disabled = true; insert into res values ('self_disable', 'accepted');
  exception when others then insert into res values ('self_disable', sqlstate); end;
  begin update public.profiles set email = 'x@example.test'; insert into res values ('change_email', 'accepted');
  exception when others then insert into res values ('change_email', sqlstate); end;
  begin update public.profiles set locale = 'fr'; insert into res values ('bad_locale', 'accepted');
  exception when others then insert into res values ('bad_locale', sqlstate); end;
end $$;
reset role;

-- User B
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
insert into res select 'b_sees_obligations', count(*)::text from public.obligations;
insert into res select 'b_sees_journeys', count(*)::text from public.journeys;
insert into res select 'b_sees_consents', count(*)::text from public.consents;
insert into res select 'b_sees_progress', count(*)::text from public.kit_progress;
insert into res select 'b_sees_profiles', count(*)::text from public.profiles;
do $$
declare n int;
begin
  update public.obligations set label = 'stolen';
  get diagnostics n = row_count; insert into res values ('b_update_a', n::text);
  delete from public.obligations;
  get diagnostics n = row_count; insert into res values ('b_delete_a', n::text);
  begin
    insert into public.obligations (user_id, type, expiry) values ('00000000-0000-0000-0000-00000000000a', 'passport', '2028-01-01');
    insert into res values ('b_insert_as_a', 'accepted');
  exception when others then insert into res values ('b_insert_as_a', sqlstate); end;
  begin
    insert into public.consents (user_id, scope, granted) values ('00000000-0000-0000-0000-00000000000a', 'assistant', true);
    insert into res values ('b_consent_as_a', 'accepted');
  exception when others then insert into res values ('b_consent_as_a', sqlstate); end;
  begin
    insert into public.journeys (obligation_id, steps)
      select o.id, (select s from steps_ok) from (select id from public.obligations) o;
    insert into res values ('b_journey_on_a', 'accepted');
  exception when others then insert into res values ('b_journey_on_a', sqlstate); end;
end $$;
reset role;

-- Back to A: the cap of 20, and B did not change anything
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
insert into res select 'a_label_after_b', label from public.obligations;
do $$ begin
  for i in 1..19 loop insert into public.obligations (type, expiry) values ('insurance', '2027-06-01'); end loop;
  insert into res select 'a_total', count(*)::text from public.obligations;
  begin
    insert into public.obligations (type, expiry) values ('insurance', '2027-06-01');
    insert into res values ('cap_21st', 'accepted');
  exception when others then insert into res values ('cap_21st', sqlstate); end;
end $$;
reset role;

select is((select v from res where k = 'a_obligations'), '1', 'A sees own obligation');
select is((select v from res where k = 'a_profile'), '1', 'A sees only own profile');
select is((select v from res where k = 'journey_8_steps'), '23514', 'a journey with 8 steps is rejected');
select is((select v from res where k = 'journey_wrong_order'), '23514', 'a journey with steps out of order is rejected');
select is((select v from res where k = 'emgs_101'), '23514', 'emgs percent above 100 is rejected');
select is((select v from res where k = 'expiry_1999'), '23514', 'an expiry before 2000 is rejected');
select is((select v from res where k = 'bad_type'), '23514', 'an unknown obligation type is rejected');
select is((select v from res where k = 'stamp_by'), '00000000-0000-0000-0000-00000000000a', 'updatedBy is the real user, not the forged value');
select is((select v from res where k = 'stamp_done'), 'true', 'doneAt is server time, not the forged value');
select is((select v from res where k = 'stamp_untouched'), 'true', 'untouched steps carry no stamps');
select is((select v from res where k = 'locale_changed'), 'ms', 'a user can change their own locale');
select is((select v from res where k = 'self_disable'), '42501', 'a user cannot disable their own account');
select is((select v from res where k = 'change_email'), '42501', 'a user cannot change the stored email');
select is((select v from res where k = 'bad_locale'), '23514', 'an unsupported locale is rejected');
select is((select v from res where k = 'b_sees_obligations'), '0', 'B cannot read A obligations');
select is((select v from res where k = 'b_sees_journeys'), '0', 'B cannot read A journeys');
select is((select v from res where k = 'b_sees_consents'), '0', 'B cannot read A consents');
select is((select v from res where k = 'b_sees_progress'), '0', 'B cannot read A kit progress');
select is((select v from res where k = 'b_sees_profiles'), '1', 'B sees only the own profile');
select is((select v from res where k = 'b_update_a'), '0', 'B cannot update A rows');
select is((select v from res where k = 'b_delete_a'), '0', 'B cannot delete A rows');
select is((select v from res where k = 'b_insert_as_a'), '42501', 'B cannot insert an obligation as A');
select is((select v from res where k = 'b_consent_as_a'), '42501', 'B cannot insert a consent as A');
select is((select v from res where k = 'a_label_after_b'), 'mine', 'A data is unchanged after B attempts');
select is((select v from res where k = 'a_total'), '20', 'A holds exactly 20 obligations');
select is((select v from res where k = 'cap_21st'), 'P0001', 'the 21st obligation is refused');

select * from finish();
rollback;
