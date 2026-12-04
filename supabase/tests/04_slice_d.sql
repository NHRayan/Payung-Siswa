-- Author: Nahid Hasan Rayan (NHR)
-- 0007: email suppressions, ai_calls metadata and assistant feedback.
begin;
select * from no_plan();

create temp table res (k text primary key, v text);
grant all on res to public;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test');

-- structure
select has_table('public', 'email_suppressions', 'email_suppressions exists');
select has_table('public', 'ai_calls', 'ai_calls exists');
select has_table('public', 'assistant_feedback', 'assistant_feedback exists');
select columns_are('public', 'ai_calls',
  array['id','at','provider','intent','mode','outcome','validation_ok','tokens_in','tokens_out','latency_ms','reply_id','locale','user_id','ip_hash'],
  'ai_calls holds metadata columns only, never content');
select columns_are('public', 'assistant_feedback',
  array['id','reply_id_hash','helpful','reason','locale','created_at'],
  'assistant_feedback holds no user id and no free text');
select col_is_pk('public', 'email_suppressions', 'email_hash', 'suppressions are keyed on the hashed email');

-- constraint enforcement
select throws_ok($$insert into public.assistant_feedback (reply_id_hash, helpful, reason) values ('x', true, 'nonsense')$$,
  '23514', null, 'feedback reason codes are closed');
insert into public.assistant_feedback (reply_id_hash, helpful) values ('x', true);
select throws_ok($$insert into public.assistant_feedback (reply_id_hash, helpful) values ('x', true)$$,
  '23505', null, 'duplicate feedback on the same reply is refused');
select throws_ok($$insert into public.email_suppressions (email_hash, reason) values ('h', 'soft_bounce')$$,
  '23514', null, 'only hard bounces and complaints suppress');
select throws_ok($$insert into public.ai_calls (provider, mode, outcome) values ('p', 'hallucinated', 'ok')$$,
  '23514', null, 'ai call modes are closed');
select throws_ok($$insert into public.ai_calls (provider, mode, outcome) values ('p', 'ai', 'crashed')$$,
  '23514', null, 'ai call outcomes are closed');

-- valid rows
insert into public.ai_calls (provider, intent, mode, outcome, validation_ok, tokens_in, tokens_out, latency_ms, reply_id, locale)
  values ('none', 'office', 'lite', 'ok', true, 0, 0, 5, 'r-1', 'en');
insert into public.assistant_feedback (reply_id_hash, helpful, reason, locale)
  values (md5('r-1'), false, 'wrong', 'en');
insert into public.email_suppressions (email_hash, reason)
  values (md5('a@example.test'), 'hard_bounce');
select is((select count(*)::int from public.ai_calls), 1, 'a metadata ai call row stores');
select is((select count(*)::int from public.assistant_feedback), 2, 'feedback rows store (the base row plus the rated one)');
select is((select count(*)::int from public.email_suppressions), 1, 'a suppression row stores');

-- no browser access, any role
do $$
declare t text;
begin
  foreach t in array array['email_suppressions','ai_calls','assistant_feedback'] loop
    begin
      execute format('set local role anon');
      execute format('select count(*) from public.%I', t);
      insert into res values ('anon_' || t, 'accepted');
    exception when others then insert into res values ('anon_' || t, sqlstate); end;
    begin
      execute format('set local role authenticated');
      execute format('select count(*) from public.%I', t);
      insert into res values ('auth_' || t, 'accepted');
    exception when others then insert into res values ('auth_' || t, sqlstate); end;
  end loop;
end $$;
reset role;
select is((select v from res where k = 'anon_email_suppressions'), '42501', 'anon cannot read suppressions');
select is((select v from res where k = 'anon_ai_calls'), '42501', 'anon cannot read ai calls');
select is((select v from res where k = 'anon_assistant_feedback'), '42501', 'anon cannot read feedback');
select is((select v from res where k = 'auth_email_suppressions'), '42501', 'authenticated cannot read suppressions');
select is((select v from res where k = 'auth_ai_calls'), '42501', 'authenticated cannot read ai calls');
select is((select v from res where k = 'auth_assistant_feedback'), '42501', 'authenticated cannot read feedback');

select * from finish();
rollback;
