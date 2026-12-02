-- Author: Nahid Hasan Rayan (NHR)
begin;
select * from no_plan();

create temp table res (k text primary key, v text);
grant all on res to public;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'c@example.test');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000a');

-- anon reads only public snapshots
set local role anon;
insert into res select 'anon_rules', count(*)::text from public.rule_sets;
insert into res select 'anon_kit', count(*)::text from public.kit_snapshots;
insert into res select 'anon_offices', (count(*) > 0)::text from public.offices;
insert into res select 'anon_tasks', (count(*) > 0)::text from public.help_tasks;
insert into res select 'anon_faq', count(*)::text from public.faq_items;
do $$
declare t text;
begin
  foreach t in array array['audit_logs','error_logs','profiles','app_settings','problem_reports','kit_items','rate_limits','events'] loop
    begin
      execute format('select count(*) from public.%I', t);
      insert into res values ('anon_' || t, 'accepted');
    exception when others then insert into res values ('anon_' || t, sqlstate); end;
  end loop;
end $$;
reset role;

-- authenticated roles and admin gating
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
insert into res select 'nonadmin_audit', count(*)::text from public.audit_logs;
insert into res select 'nonadmin_settings', count(*)::text from public.app_settings;
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
insert into res select 'admin_aal1_audit', count(*)::text from public.audit_logs;
insert into res select 'admin_aal1_is_admin', public.is_admin()::text;
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
insert into res select 'admin_aal2_audit', (count(*) > 0)::text from public.audit_logs;
insert into res select 'admin_aal2_settings', (count(*) > 0)::text from public.app_settings;
insert into res select 'admin_aal2_kit_items', (count(*) > 0)::text from public.kit_items;
reset role;

select is((select v from res where k = 'anon_rules'), '1', 'anon reads the published rule set');
select is((select v from res where k = 'anon_kit'), '1', 'anon reads the published kit snapshot');
select is((select v from res where k = 'anon_offices'), 'true', 'anon reads offices');
select is((select v from res where k = 'anon_tasks'), 'true', 'anon reads help tasks');
select is((select v from res where k = 'anon_faq'), '0', 'anon sees no draft FAQ');
select is((select v from res where k = 'anon_audit_logs'), '42501', 'anon cannot read audit logs');
select is((select v from res where k = 'anon_error_logs'), '42501', 'anon cannot read error logs');
select is((select v from res where k = 'anon_profiles'), '42501', 'anon cannot read profiles');
select is((select v from res where k = 'anon_app_settings'), '42501', 'anon cannot read settings');
select is((select v from res where k = 'anon_problem_reports'), '42501', 'anon cannot read problem reports');
select is((select v from res where k = 'anon_kit_items'), '42501', 'anon cannot read the working kit');
select is((select v from res where k = 'anon_rate_limits'), '42501', 'anon cannot read rate limits');
select is((select v from res where k = 'anon_events'), '42501', 'anon cannot read events');
select is((select v from res where k = 'nonadmin_audit'), '0', 'a non admin sees no audit rows, even with aal2');
select is((select v from res where k = 'nonadmin_settings'), '0', 'a non admin sees no settings');
select is((select v from res where k = 'admin_aal1_audit'), '0', 'an admin without aal2 sees no audit rows');
select is((select v from res where k = 'admin_aal1_is_admin'), 'false', 'is_admin is false without aal2');
select is((select v from res where k = 'admin_aal2_audit'), 'true', 'an admin with aal2 reads audit rows');
select is((select v from res where k = 'admin_aal2_settings'), 'true', 'an admin with aal2 reads settings');
select is((select v from res where k = 'admin_aal2_kit_items'), 'true', 'an admin with aal2 reads the working kit');

-- audit is append only
select throws_ok($$update public.audit_logs set action = 'x'$$, 'P0001', null, 'audit rows cannot be updated');
select throws_ok($$delete from public.audit_logs$$, 'P0001', null, 'audit rows cannot be deleted');
select throws_ok($$truncate public.audit_logs$$, 'P0001', null, 'audit rows cannot be truncated');

-- publishing refuses unsourced items
update public.kit_items set source_title = null where id = 'link-mjiit-home';
select throws_ok($$select private.publish_kit('x')$$, 'P0001', null, 'publish_kit refuses an item without a source title');
update public.kit_items set source_title = 'MJIIT website' where id = 'link-mjiit-home';
select is(private.publish_kit('second'), 2, 'publish_kit makes version 2 once everything is sourced');
select is((select jsonb_array_length(snapshot -> 'items') from public.kit_snapshots where version = 2),
          (select count(*)::int from public.kit_items), 'the snapshot holds every kit item');
select is((select jsonb_array_length(snapshot -> 'items' -> 0 -> 'guide' -> 'steps') from public.kit_snapshots where version = 2),
          12, 'guide 1 keeps its 12 steps in the snapshot');
select throws_ok($$select private.publish_ruleset('x')$$, 'P0001', null, 'publish_ruleset refuses unsourced rules');
update public.rule_draft set data = jsonb_set(data, '{rules}', (select jsonb_agg(r || '{"source":"Official notice"}'::jsonb) from jsonb_array_elements(data -> 'rules') r));
select is(private.publish_ruleset('second'), 2, 'publish_ruleset makes version 2 once everything is sourced');

-- rate limit
select is(private.rate_limit_check('t:1', 2, 60), true, 'rate limit allows the first call');
select is(private.rate_limit_check('t:1', 2, 60), true, 'rate limit allows the second call');
select is(private.rate_limit_check('t:1', 2, 60), false, 'rate limit refuses the third call');
select is(private.rate_limit_check('t:2', 2, 60), true, 'rate limit keys are independent');

-- error reporting
select private.report_error('fp1', 'server', '/api/x', 'boom', 'at f (x.ts:1)', '{}', null, 'req1') from generate_series(1, 25);
select is((select count from public.error_groups where fingerprint = 'fp1'), 25::bigint, 'error group counts every occurrence');
select is((select count(*)::int from public.error_logs where fingerprint = 'fp1'), 20, 'error logs are capped at 20 an hour');
update public.error_groups set status = 'resolved' where fingerprint = 'fp1';
select private.report_error('fp1', 'server', '/api/x', 'boom', 'at f (x.ts:1)', '{}', null, 'req2');
select is((select status || ':' || regressed::text from public.error_groups where fingerprint = 'fp1'), 'open:true', 'a resolved error that returns reopens as a regression');

-- delete my data
insert into public.obligations (user_id, type, expiry) values ('00000000-0000-0000-0000-00000000000c', 'passport', '2030-01-01');
insert into public.consents (user_id, scope, granted) values ('00000000-0000-0000-0000-00000000000c', 'telemetry', true);
insert into public.kit_progress (user_id, guide_id, step_key) values ('00000000-0000-0000-0000-00000000000c', 'g', 's');
insert into public.reminders (user_id, kind, send_on) values ('00000000-0000-0000-0000-00000000000c', 'expiry', '2029-01-01');
insert into public.email_outbox (user_id, to_email, template) values ('00000000-0000-0000-0000-00000000000c', 'c@example.test', 'x');
insert into public.email_outbox (user_id, to_email, template) values (null, 'c@example.test', 'problem_received');
insert into public.events (user_id, name) values ('00000000-0000-0000-0000-00000000000c', 'app_open');
insert into public.problem_reports (user_id, email, type, message) values ('00000000-0000-0000-0000-00000000000c', 'c@example.test', 'idea', 'hello');
select private.delete_user_data('00000000-0000-0000-0000-00000000000c');
select is((select (select count(*) from public.obligations where user_id = '00000000-0000-0000-0000-00000000000c')
              + (select count(*) from public.consents where user_id = '00000000-0000-0000-0000-00000000000c')
              + (select count(*) from public.kit_progress where user_id = '00000000-0000-0000-0000-00000000000c')
              + (select count(*) from public.reminders where user_id = '00000000-0000-0000-0000-00000000000c')
              + (select count(*) from public.email_outbox where to_email = 'c@example.test')
              + (select count(*) from public.events where user_id = '00000000-0000-0000-0000-00000000000c')
              + (select count(*) from public.problem_reports where user_id = '00000000-0000-0000-0000-00000000000c')),
          0::bigint, 'delete_user_data leaves no rows about the user');
select is((select count(*)::int from public.problem_reports where message = 'hello' and email is null and user_id is null), 1,
          'the problem report stays, anonymised');
select lives_ok($$select private.delete_user_data('00000000-0000-0000-0000-00000000000c')$$, 'delete_user_data is idempotent');

-- retention
insert into public.events (name, created_at) values ('old', now() - interval '100 days'), ('new', now());
insert into public.audit_logs (action, at) values ('ancient', now() - interval '2 years');
select private.retention_sweep();
select is((select count(*)::int from public.events where name = 'old'), 0, 'retention removes events older than 90 days');
select is((select count(*)::int from public.events where name = 'new'), 1, 'retention keeps recent events');
select is((select count(*)::int from public.audit_logs where action = 'ancient'), 0, 'retention removes audit rows older than a year');
select throws_ok($$delete from public.audit_logs$$, 'P0001', null, 'audit stays append only after a sweep');

select * from finish();
rollback;
