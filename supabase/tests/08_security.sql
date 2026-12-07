-- Author: Nahid Hasan Rayan (NHR)
begin;
select * from no_plan();
select is((select count(*)::int from pg_class where relname in ('security_events','blocked_ips','admin_alert_prefs') and relrowsecurity), 3, 'security tables have row level security on');
select is((select count(*)::int from information_schema.role_table_grants where table_name in ('security_events','blocked_ips','admin_alert_prefs') and grantee in ('anon','authenticated')), 0, 'browsers cannot read or write security data');
select throws_ok($$insert into public.security_events (kind, severity) values ('made_up', 'high')$$, '23514', null, 'event kinds are fixed');
select throws_ok($$insert into public.security_events (kind, severity) values ('login_failed', 'extreme')$$, '23514', null, 'severities are fixed');
select lives_ok($$insert into public.security_events (kind, severity, email, ip) values ('login_failed', 'low', 'x@y.my', '203.0.113.9')$$, 'a failed sign-in can be recorded');
-- Everything that goes on lands on the timeline, through triggers.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'admin@test.my') on conflict do nothing;
select lives_ok($$select private.write_audit('00000000-0000-0000-0000-0000000000a1', 'role.grant', 'someone', '{"role":"iss","reason":"x"}')$$, 'a role grant is audited');
select is((select severity from public.security_events where kind = 'role_change' order by id desc limit 1), 'high', 'a role change becomes a high security event');
select is((select detail ? 'reason' from public.security_events where kind = 'role_change' order by id desc limit 1), false, 'the free-text reason is not copied into security data');
select lives_ok($$select private.write_audit('00000000-0000-0000-0000-0000000000a1', 'person.view', 'someone')$$, 'an ordinary view is audited');
select is((select count(*)::int from public.security_events where path = 'person.view'), 0, 'ordinary views do not raise security events');
select is((select count(*)::int from public.security_events where kind = 'role_change' and alerted_at is null), 1, 'database events wait for the cron to push them');
select is((select count(*)::int from pg_trigger where tgname = 'security_activity'), 3, 'new accounts, requests and feedback are watched');
select * from finish();
rollback;
