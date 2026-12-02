-- Author: Nahid Hasan Rayan (NHR)
-- Every security definer function lives in schema private with an empty search_path.
-- EXECUTE is revoked from public, anon and authenticated, and granted to service_role only.

create or replace function private.write_audit(p_actor uuid, p_action text, p_target text default null, p_meta jsonb default '{}')
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  insert into public.audit_logs (actor, action, target, meta) values (p_actor, p_action, p_target, coalesce(p_meta, '{}'))
  returning id into v_id;
  return v_id;
end $$;

create or replace function private.rate_limit_check(p_key text, p_max int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_bucket timestamptz; v_count int;
begin
  if p_window_seconds < 1 then raise exception 'window must be positive'; end if;
  v_bucket := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.rate_limits as r (key, bucket, count) values (p_key, v_bucket, 1)
  on conflict (key, bucket) do update set count = r.count + 1
  returning r.count into v_count;
  return v_count <= p_max;
end $$;

-- Upserts the error group and keeps at most 20 log rows per fingerprint per hour.
create or replace function private.report_error(
  p_fingerprint text, p_source text, p_route text, p_message text, p_top_frame text,
  p_context jsonb, p_user uuid, p_request_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.error_groups as g (fingerprint, source, route, message, top_frame, count)
  values (p_fingerprint, p_source, p_route, left(p_message, 500), left(p_top_frame, 300), 1)
  on conflict (fingerprint) do update set
    count = g.count + 1,
    last_seen = now(),
    regressed = g.regressed or g.status = 'resolved',
    status = case when g.status = 'resolved' then 'open' else g.status end,
    resolved_at = case when g.status = 'resolved' then null else g.resolved_at end;
  if (select count(*) from public.error_logs where fingerprint = p_fingerprint and created_at > now() - interval '1 hour') < 20 then
    insert into public.error_logs (fingerprint, request_id, user_id, context)
    values (p_fingerprint, p_request_id, p_user, coalesce(p_context, '{}'));
  end if;
end $$;

-- Promotes the single draft to a new published version. Refuses any rule without a source.
create or replace function private.publish_ruleset(p_note text default null)
returns int language plpgsql security definer set search_path = '' as $$
declare v_data jsonb; v_next int; v_bad text;
begin
  select data into v_data from public.rule_draft where id = 1;
  if v_data is null then raise exception 'NO_DRAFT' using errcode = 'P0001'; end if;
  select string_agg(r ->> 'id', ', ') into v_bad
  from jsonb_array_elements(v_data -> 'rules') r
  where nullif(trim(coalesce(r ->> 'source', '')), '') is null;
  if v_bad is not null then raise exception 'UNSOURCED_RULES: %', v_bad using errcode = 'P0001'; end if;
  select coalesce(max(version), 0) + 1 into v_next from public.rule_sets;
  insert into public.rule_sets (version, note, data) values (v_next, p_note, v_data);
  perform private.write_audit(null, 'ruleset.publish', v_next::text, jsonb_build_object('note', p_note));
  return v_next;
end $$;

-- Freezes the kit into a new public snapshot. Refuses any item without a source title.
create or replace function private.publish_kit(p_note text default null)
returns int language plpgsql security definer set search_path = '' as $$
declare v_next int; v_bad text;
begin
  select string_agg(id, ', ') into v_bad from public.kit_items where nullif(trim(coalesce(source_title, '')), '') is null;
  if v_bad is not null then raise exception 'UNSOURCED_KIT_ITEMS: %', v_bad using errcode = 'P0001'; end if;
  select coalesce(max(version), 0) + 1 into v_next from public.kit_snapshots;
  insert into public.kit_snapshots (version, note, snapshot)
  select v_next, p_note, jsonb_build_object('items', coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'category', category, 'kind', kind, 'title', title, 'summary', summary, 'url', url,
    'sourceTitle', source_title, 'audience', audience, 'status', status, 'trackChanges', track_changes,
    'linkState', link_state, 'synonyms', synonyms, 'guide', guide, 'sort', sort) order by sort, id), '[]'::jsonb))
  from public.kit_items;
  perform private.write_audit(null, 'kit.publish', v_next::text, jsonb_build_object('note', p_note));
  return v_next;
end $$;

create or replace function private.delete_user_data(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  select email into v_email from public.profiles where id = p_user;
  delete from public.kit_progress where user_id = p_user;
  delete from public.reminders where user_id = p_user;
  delete from public.journeys where user_id = p_user;
  delete from public.obligations where user_id = p_user;
  delete from public.consents where user_id = p_user;
  delete from public.email_outbox where user_id = p_user or (v_email is not null and v_email <> '' and to_email = v_email);
  update public.events set user_id = null where user_id = p_user;
  update public.error_logs set user_id = null where user_id = p_user;
  update public.problem_reports set user_id = null, email = null where user_id = p_user;
end $$;

create or replace function private.retention_sweep() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb := '{}'; n bigint;
begin
  with d as (delete from public.events where created_at < now() - interval '90 days' returning 1) select count(*) into n from d;
  r := r || jsonb_build_object('events', n);
  with d as (delete from public.error_logs e using public.error_groups g
             where e.fingerprint = g.fingerprint and g.status = 'resolved' and e.created_at < now() - interval '30 days' returning 1)
  select count(*) into n from d;
  r := r || jsonb_build_object('error_logs', n);
  with d as (delete from public.email_outbox where created_at < now() - interval '90 days' returning 1) select count(*) into n from d;
  r := r || jsonb_build_object('email_outbox', n);
  with d as (delete from public.api_metrics where at < now() - interval '7 days' returning 1) select count(*) into n from d;
  r := r || jsonb_build_object('api_metrics', n);
  with d as (delete from public.search_queries where day < ((now() at time zone 'Asia/Kuala_Lumpur')::date - 30) returning 1) select count(*) into n from d;
  r := r || jsonb_build_object('search_queries', n);
  with d as (delete from public.health_snapshots where at < now() - interval '30 days' returning 1) select count(*) into n from d;
  r := r || jsonb_build_object('health_snapshots', n);
  with d as (delete from public.rate_limits where bucket < now() - interval '2 hours' returning 1) select count(*) into n from d;
  r := r || jsonb_build_object('rate_limits', n);
  perform set_config('app.audit_retention', 'on', true);
  with d as (delete from public.audit_logs where at < now() - interval '1 year' returning 1) select count(*) into n from d;
  perform set_config('app.audit_retention', 'off', true);
  r := r || jsonb_build_object('audit_logs', n);
  return r;
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;
