// Author: Nahid Hasan Rayan (NHR)
// Admin (Slice C) queries. Every route calls requireAdmin first; the lib here
// only reads and writes through the service connection, and every mutation
// goes through audit() so the action lands in the append-only audit log.
import { CONTRACT_VERSION, AdminSettingsSchema } from '@payung/contract'
import type { AdminOverview, AdminHealth, AdminUserRow, AdminProblem, ErrorGroup, AdminSettings, AdminUsersQuery } from '@payung/contract'
import { ApiError } from './errors'
import { env } from './env'
import { clearSettingsCache, getSettings } from './settings'
import type { Sql } from './sql'

const iso = (d: Date | string | null): string | null => (d === null ? null : d instanceof Date ? d.toISOString() : new Date(d).toISOString())

export async function audit(db: Sql, actorId: string, action: string, target?: string, meta: Record<string, unknown> = {}): Promise<void> {
  await db`select private.write_audit(${actorId}, ${action}, ${target ?? null}, ${db.json(meta as never)})`
}

/** KL-day-keyed date string from a Date. */
const dayStr = (d: Date): string => d.toISOString().slice(0, 10)

// ---------------------------------------------------------------------------
// Overview: 14 days of daily_stats, headline counts, last cron, versions.

export async function getOverview(db: Sql): Promise<AdminOverview> {
  const [stats, counts] = await Promise.all([
    db<{ day: Date; signups: number; visitors: number; check_runs: number; kit_opens: number; assistant: number; api_p50_ms: number | null; api_p95_ms: number | null }[]>`
      select day, signups, visitors, check_runs, kit_opens, assistant, api_p50_ms, api_p95_ms
      from public.daily_stats where day > current_date - 14 order by day`,
    db<{ users: number; open_problems: number; open_errors: number }[]>`
      select
        (select count(*)::int from public.profiles) as users,
        (select count(*)::int from public.problem_reports where status = 'open') as open_problems,
        (select count(*)::int from public.error_groups where status = 'open') as open_errors`,
  ])
  const [cron] = await db<{ started_at: Date; ok: boolean }[]>`
    select r.started_at, not exists (select 1 from public.job_runs f where not f.ok
      and f.started_at between r.started_at - interval '1 minute' and r.started_at + interval '2 minutes') as ok
    from (select started_at from public.job_runs where step = 'keep_alive' order by started_at desc limit 1) r`
  const [versions] = await db<{ rule_set: number | null; kit: number | null }[]>`
    select
      (select max(version) from public.rule_sets) as rule_set,
      (select max(version) from public.kit_snapshots) as kit`
  return {
    dailyStats: stats.map((s) => ({
      day: dayStr(s.day), signups: s.signups, visitors: s.visitors, checkRuns: s.check_runs,
      kitOpens: s.kit_opens, assistant: s.assistant, apiP50Ms: s.api_p50_ms, apiP95Ms: s.api_p95_ms,
    })),
    users: counts[0]?.users ?? 0,
    openProblems: counts[0]?.open_problems ?? 0,
    openErrorGroups: counts[0]?.open_errors ?? 0,
    lastCron: cron ? { at: iso(cron.started_at)!, ok: cron.ok } : null,
    versions: { contract: CONTRACT_VERSION, releaseSha: env().RELEASE_SHA, ruleSet: versions?.rule_set ?? null, kit: versions?.kit ?? null },
  }
}

// ---------------------------------------------------------------------------
// Users: cursor list over profiles with obligation counts and consent scopes.

export interface UserPage { data: AdminUserRow[]; nextCursor: string | null }

const USER_COLUMNS = 'id, email, locale, campus, disabled, created_at, last_seen_at'

export async function listUsers(db: Sql, q: AdminUsersQuery): Promise<UserPage> {
  // The cursor is the (created_at, id) pair of the last row, base64-encoded.
  let cursorAt: Date | null = null
  let cursorId: string | null = null
  if (q.cursor) {
    try {
      const [a, i] = JSON.parse(Buffer.from(q.cursor, 'base64').toString('utf8')) as [string, string]
      cursorAt = new Date(a)
      cursorId = i
    } catch {
      throw new ApiError('VALIDATION', 'Bad cursor.')
    }
  }
  const emailPattern = q.q ? q.q.trim() : null
  const rows = await db<Record<string, unknown>[]>`
    select p.id, p.email, p.display_name, p.matric_no, p.locale, p.campus, p.disabled, p.created_at, p.last_seen_at,
           (select count(*)::int from public.obligations o where o.user_id = p.id) as obligation_count,
           coalesce((select json_agg(c.scope order by c.scope) from public.consents c
                     where c.user_id = p.id and c.granted), '[]'::json) as consent_scopes
    from public.profiles p
    where (${emailPattern}::text is null or p.email ilike '%' || ${emailPattern} || '%'
           or p.display_name ilike '%' || ${emailPattern} || '%' or p.matric_no ilike '%' || ${emailPattern} || '%')
      and (${q.disabled} = 'all' or p.disabled = (${q.disabled} = 'yes'))
      and (${cursorAt}::timestamptz is null or (p.created_at, p.id) > (${cursorAt}, ${cursorId}))
    order by p.created_at desc, p.id desc
    limit ${q.limit + 1}`
  const data: AdminUserRow[] = rows.slice(0, q.limit).map((r) => ({
    id: r.id as string,
    email: r.email as string,
    displayName: (r.display_name as string | null) ?? null,
    matricNo: (r.matric_no as string | null) ?? null,
    locale: r.locale as string,
    campus: (r.campus as string | null),
    disabled: r.disabled as boolean,
    createdAt: iso(r.created_at as Date)!,
    lastSeenAt: iso(r.last_seen_at as Date | null),
    obligationCount: r.obligation_count as number,
    consentScopes: (r.consent_scopes ?? []) as AdminUserRow['consentScopes'],
  }))
  const last = rows[q.limit] as Record<string, unknown> | undefined
  const nextCursor = last
    ? Buffer.from(JSON.stringify([iso(last.created_at as Date), last.id])).toString('base64')
    : null
  return { data, nextCursor }
}

export interface AdminUserDetail extends AdminUserRow {
  consents: Array<{ scope: string; granted: boolean; version: string | null; updatedAt: string }>
  obligations: Array<{ id: string; type: string; expiry: string; label: string | null }>
  problemCount: number
}

export async function getUserDetail(db: Sql, actorId: string, userId: string): Promise<AdminUserDetail> {
  const [row] = await db<Record<string, unknown>[]>`
    select p.id, p.email, p.locale, p.campus, p.disabled, p.created_at, p.last_seen_at,
           (select count(*)::int from public.obligations o where o.user_id = p.id) as obligation_count,
           coalesce((select json_agg(c.scope order by c.scope) from public.consents c
                     where c.user_id = p.id and c.granted), '[]'::json) as consent_scopes
    from public.profiles p where p.id = ${userId}`
  if (!row) throw new ApiError('NOT_FOUND', 'User not found.')
  const [consents, obligations, problems] = await Promise.all([
    db<{ scope: string; granted: boolean; version: string | null; updated_at: Date }[]>`
      select scope, granted, version, updated_at from public.consents where user_id = ${userId} order by scope`,
    db<{ id: string; type: string; expiry: string; label: string | null }[]>`
      select id, type, expiry::text, label from public.obligations where user_id = ${userId} order by created_at`,
    db<{ n: number }[]>`select count(*)::int as n from public.problem_reports where user_id = ${userId}`,
  ])
  // Every detail view is audited; the target is the user id the admin opened.
  await audit(db, actorId, 'user.view', userId)
  return {
    id: row.id as string,
    email: row.email as string,
    locale: row.locale as string,
    campus: row.campus as string | null,
    disabled: row.disabled as boolean,
    createdAt: iso(row.created_at as Date)!,
    lastSeenAt: iso(row.last_seen_at as Date | null),
    obligationCount: row.obligation_count as number,
    consentScopes: (row.consent_scopes ?? []) as AdminUserRow['consentScopes'],
    consents: consents.map((c) => ({ scope: c.scope, granted: c.granted, version: c.version, updatedAt: iso(c.updated_at)! })),
    obligations: obligations.map((o) => ({ id: o.id, type: o.type, expiry: o.expiry, label: o.label })),
    problemCount: problems[0]?.n ?? 0,
  }
}

/** Destructive: requires recent TOTP at the route, audited here. */
export async function setUserDisabled(db: Sql, actorId: string, userId: string, disabled: boolean): Promise<void> {
  const [row] = await db<{ id: string }[]>`
    update public.profiles set disabled = ${disabled} where id = ${userId} returning id`
  if (!row) throw new ApiError('NOT_FOUND', 'User not found.')
  await audit(db, actorId, disabled ? 'user.disable' : 'user.enable', userId)
}

// ---------------------------------------------------------------------------
// Errors: grouped list and status patch.

export async function listErrorGroups(db: Sql, status: 'open' | 'resolved' | 'ignored' | 'all' = 'open'): Promise<ErrorGroup[]> {
  const rows = await db<Record<string, unknown>[]>`
    select fingerprint, source, route, message, top_frame, status, regressed, count, first_seen, last_seen, resolved_at
    from public.error_groups
    where (${status} = 'all' or status = ${status})
    order by (status = 'open') desc, last_seen desc
    limit 100`
  return rows.map((r) => ({
    fingerprint: r.fingerprint as string,
    source: r.source as string,
    route: r.route as string | null,
    message: r.message as string,
    topFrame: r.top_frame as string | null,
    status: r.status as ErrorGroup['status'],
    regressed: r.regressed as boolean,
    count: Number(r.count),
    firstSeen: iso(r.first_seen as Date)!,
    lastSeen: iso(r.last_seen as Date)!,
    resolvedAt: iso(r.resolved_at as Date | null),
  }))
}

export async function patchErrorGroup(db: Sql, actorId: string, fingerprint: string, status: 'open' | 'resolved' | 'ignored'): Promise<void> {
  const [row] = await db<{ fingerprint: string }[]>`
    update public.error_groups set status = ${status}, resolved_at = case when ${status} = 'resolved' then now() else null end
    where fingerprint = ${fingerprint} returning fingerprint`
  if (!row) throw new ApiError('NOT_FOUND', 'Error group not found.')
  await audit(db, actorId, 'error.status', fingerprint, { status })
}

// ---------------------------------------------------------------------------
// Problems: inbox and status/notes patch.

export async function listProblems(db: Sql, status: string | null): Promise<AdminProblem[]> {
  const rows = await db<Record<string, unknown>[]>`
    select id, type, message, page, locale, email, status, admin_notes, reply_requested, quotable, created_at
    from public.problem_reports
    where (${status}::text is null or status = ${status})
    order by created_at desc limit 100`
  return rows.map((r) => ({
    id: r.id as string,
    type: r.type as string,
    message: r.message as string,
    page: r.page as string | null,
    locale: r.locale as string | null,
    email: r.email as string | null,
    status: r.status as AdminProblem['status'],
    adminNotes: r.admin_notes as string | null,
    replyRequested: r.reply_requested as boolean,
    quotable: r.quotable as boolean,
    createdAt: iso(r.created_at as Date)!,
  }))
}

export async function patchProblem(db: Sql, actorId: string, id: string, patch: { status?: 'open' | 'replied' | 'resolved' | 'spam'; adminNotes?: string | null }): Promise<void> {
  const [row] = await db<{ id: string }[]>`
    update public.problem_reports set
      status = coalesce(${patch.status ?? null}, status),
      admin_notes = coalesce(${patch.adminNotes ?? null}, admin_notes),
      resolved_at = case when ${patch.status ?? null} = 'resolved' then now() else resolved_at end
    where id = ${id} returning id`
  if (!row) throw new ApiError('NOT_FOUND', 'Problem not found.')
  await audit(db, actorId, 'problem.update', id, { status: patch.status ?? undefined })
}

// ---------------------------------------------------------------------------
// Settings: read the whole app_settings table as one document, write it back.

export async function getAdminSettings(db: Sql): Promise<AdminSettings> {
  const raw = await getSettings()
  return AdminSettingsSchema.parse({
    maintenance: raw.maintenance,
    accounts_required: raw.accounts_required,
    telemetry_enabled: raw.telemetry_enabled,
    assistant_mode: raw.assistant_mode,
    email_daily_budget: raw.email_daily_budget,
    privacy_version: raw.privacy_version,
    flags: raw.flags,
  })
}

export async function putAdminSettings(db: Sql, actorId: string, settings: AdminSettings): Promise<void> {
  const doc: Array<[string, unknown]> = [
    ['maintenance', settings.maintenance],
    ['accounts_required', settings.accounts_required],
    ['telemetry_enabled', settings.telemetry_enabled],
    ['assistant_mode', settings.assistant_mode],
    ['email_daily_budget', settings.email_daily_budget],
    ['privacy_version', settings.privacy_version],
    ['flags', settings.flags],
  ]
  for (const [key, value] of doc) {
    await db`
      insert into public.app_settings (key, value) values (${key}, ${db.json(value as never)})
      on conflict (key) do update set value = excluded.value, updated_at = now()`
  }
  clearSettingsCache()
  await audit(db, actorId, 'settings.update', undefined, { keys: doc.map(([k]) => k) })
}

// ---------------------------------------------------------------------------
// Health: one call with the full operational picture.

export async function getHealth(db: Sql): Promise<AdminHealth> {
  const startedAt = performance.now()
  await db`select 1`
  const dbMs = Math.max(1, Math.ceil(performance.now() - startedAt))
  const [dbInfo] = await db<{ bytes: number }[]>`select pg_database_size(current_database())::bigint as bytes`
  const tables = await db<{ name: string; bytes: number }[]>`
    select relname as name, pg_total_relation_size(c.oid)::bigint as bytes
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
    order by pg_total_relation_size(c.oid) desc limit 5`
  const [cron] = await db<{ started_at: Date; ok: boolean }[]>`
    select r.started_at, not exists (select 1 from public.job_runs f where not f.ok
      and f.started_at between r.started_at - interval '1 minute' and r.started_at + interval '2 minutes') as ok
    from (select started_at from public.job_runs where step = 'keep_alive' order by started_at desc limit 1) r`
  const [email] = await db<{ sent_today: number; budget: number; bounced: number; total: number }[]>`
    select
      (select count(*)::int from public.email_outbox where sent_at::date = current_date) as sent_today,
      (select (value ->> 0)::int from public.app_settings where key = 'email_daily_budget') as budget,
      (select count(*)::int from public.email_outbox where status = 'bounced') as bounced,
      (select count(*)::int from public.email_outbox where status in ('sent','delivered','bounced')) as total`
  const [broken] = await db<{ n: number }[]>`
    select count(*)::int as n from public.kit_items where link_state in ('broken', 'changed')`
  const [versions] = await db<{ rule_set: number | null; kit: number | null }[]>`
    select (select max(version) from public.rule_sets) as rule_set, (select max(version) from public.kit_snapshots) as kit`
  const now = Date.now()
  const cronAt = cron ? new Date(cron.started_at).getTime() : null
  return {
    db: { latencyMs: dbMs, bytes: Number(dbInfo?.bytes ?? 0) },
    largestTables: tables.map((t) => ({ name: t.name, bytes: Number(t.bytes) })),
    lastCron: cron ? { at: iso(cron.started_at)!, ok: cron.ok, ageHours: Math.max(0, (now - cronAt!) / 3_600_000) } : null,
    email: {
      sentToday: email?.sent_today ?? 0,
      budget: email?.budget ?? 0,
      bouncedPct: email && email.total > 0 ? Math.round((email.bounced / email.total) * 1000) / 10 : 0,
    },
    brokenKitLinks: broken?.n ?? 0,
    versions: { releaseSha: env().RELEASE_SHA, ruleSet: versions?.rule_set ?? null, kit: versions?.kit ?? null },
  }
}

