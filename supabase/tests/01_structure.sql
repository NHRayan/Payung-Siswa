-- Author: Nahid Hasan Rayan (NHR)
begin;
select * from no_plan();

select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
          0, 'RLS is enabled on every public table');

select is((select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prosecdef),
          array['is_admin']::text[], 'is_admin is the only security definer function in public');

select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname in ('private', 'public') and p.prosecdef and not coalesce(p.proconfig @> array['search_path=""'], false)),
          0, 'every security definer function pins an empty search_path');

select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'private' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))),
          0, 'anon and authenticated cannot execute any private function');

select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'private' and not has_function_privilege('service_role', p.oid, 'execute')),
          0, 'service_role can execute every private function');

select is((select count(*)::int from information_schema.role_table_grants
           where table_schema = 'public' and grantee = 'anon' and privilege_type <> 'SELECT'),
          0, 'anon holds SELECT only');

select is((select count(*)::int from information_schema.role_table_grants
           where table_schema = 'public' and grantee = 'anon' and table_name in
             ('profiles','obligations','journeys','consents','reminders','kit_progress','audit_logs','error_logs','error_groups',
              'events','email_outbox','problem_reports','app_settings','rate_limits','admins')),
          0, 'anon has no grant on user or admin tables');

-- anon RPC to private functions fails
set local role anon;
select throws_ok($$select private.rate_limit_check('k', 1, 60)$$, '42501', null, 'anon cannot call rate_limit_check');
select throws_ok($$select private.write_audit(null, 'x')$$, '42501', null, 'anon cannot call write_audit');
select throws_ok($$select private.publish_kit('x')$$, '42501', null, 'anon cannot call publish_kit');
select throws_ok($$select private.delete_user_data(gen_random_uuid())$$, '42501', null, 'anon cannot call delete_user_data');
reset role;

set local role authenticated;
select throws_ok($$select private.rate_limit_check('k', 1, 60)$$, '42501', null, 'authenticated cannot call rate_limit_check');
select throws_ok($$select private.retention_sweep()$$, '42501', null, 'authenticated cannot call retention_sweep');
reset role;

select * from finish();
rollback;
