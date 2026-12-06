-- Author: Nahid Hasan Rayan (NHR)
-- Round 4: profile sync from sign-up metadata, Ask NHR consents, and the learning tables stay server-only.
begin;
select * from no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'sync@graduate.utm.my',
   '{"display_name":"  Aisha  ","matric_no":"a24mj 0123","terms_version":"2026-12-06","terms_accepted_at":"2026-12-06T10:00:00Z"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'bad@graduate.utm.my', '{"matric_no":"<script>","terms_accepted_at":"not a date"}');

select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'Aisha', 'display name copied and trimmed');
select is((select matric_no from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'A24MJ0123', 'matric copied, upper case, no spaces');
select ok((select terms_accepted_at is not null from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'terms agreement copied');
select is((select matric_no from public.profiles where id = '00000000-0000-0000-0000-0000000000a2'), null, 'an invalid matric is dropped, not stored');
select is((select terms_accepted_at from public.profiles where id = '00000000-0000-0000-0000-0000000000a2'), null, 'a bad timestamp does not block sign-up');

select lives_ok($$insert into public.consents (user_id, scope, granted) values ('00000000-0000-0000-0000-0000000000a1', 'nhr_memory', true)$$, 'nhr_memory is a valid consent scope');
select throws_ok($$insert into public.consents (user_id, scope, granted) values ('00000000-0000-0000-0000-0000000000a1', 'everything', true)$$, '23514', null, 'unknown scopes are still rejected');

select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relname in ('nhr_answers','nhr_questions','nhr_item_stats','nhr_memory') and c.relrowsecurity), 4,
          'every Ask NHR table has row level security on');
select is((select count(*)::int from information_schema.role_table_grants
           where table_schema = 'public' and grantee in ('anon','authenticated')
             and table_name in ('nhr_answers','nhr_questions','nhr_item_stats','nhr_memory')), 0,
          'browsers have no grant on Ask NHR tables');

insert into public.nhr_memory (user_id) values ('00000000-0000-0000-0000-0000000000a1');
delete from auth.users where id = '00000000-0000-0000-0000-0000000000a1';
select is((select count(*)::int from public.nhr_memory where user_id = '00000000-0000-0000-0000-0000000000a1'), 0, 'memory is deleted with the account');

select throws_ok($$insert into public.nhr_questions (reply_id, question, cluster, mode) values ('r1', 'q', 'c', 'telepathy')$$, '23514', null, 'question mode is checked');
select throws_ok($$insert into public.nhr_answers (question, answer, source_url) values ('qq', 'aa', 'http://insecure.example')$$, '23514', null, 'answer sources must be https');

select * from finish();
rollback;
