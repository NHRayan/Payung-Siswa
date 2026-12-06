-- Author: Nahid Hasan Rayan (NHR)
-- Activity days: server-only, one row per person per day, gone with the account.
begin;
select * from no_plan();
insert into auth.users (id, email, last_sign_in_at) values ('00000000-0000-0000-0000-0000000000c1', 'act@graduate.utm.my', now());
select ok((select relrowsecurity from pg_class where oid = 'public.activity_days'::regclass), 'row level security is on');
select is((select count(*)::int from information_schema.role_table_grants where table_name = 'activity_days' and grantee in ('anon','authenticated')), 0, 'browsers have no grant');
insert into public.activity_days (user_id, day) values ('00000000-0000-0000-0000-0000000000c1', current_date);
select throws_ok($$insert into public.activity_days (user_id, day) values ('00000000-0000-0000-0000-0000000000c1', current_date)$$, '23505', null, 'one row per person per day');
select throws_ok($$update public.activity_days set hits = -1$$, '23514', null, 'hits cannot be negative');
delete from auth.users where id = '00000000-0000-0000-0000-0000000000c1';
select is((select count(*)::int from public.activity_days where user_id = '00000000-0000-0000-0000-0000000000c1'), 0, 'activity goes with the account');
select * from finish();
rollback;
