// Author: Nahid Hasan Rayan (NHR)
// People and activity for admins: who uses Payung, their role, when they were last active and how
// often, what they have saved and asked for. Activity is one row per person per KL day, written by
// the API at most every few minutes, so it costs nothing on most requests.
import { z } from 'zod'
import type { Sql } from './sql'
import { ApiError } from './errors'

// ---------------------------------------------------------------- heartbeat

const TOUCH_EVERY_MS = 5 * 60_000
const lastTouch = new Map<string, number>()

/** Notes that this account used Payung now. Throttled per instance; never throws. */
export async function touchActivity(db: Sql, userId: string, nowMs = Date.now()): Promise<boolean> {
  const prev = lastTouch.get(userId) ?? 0
  if (nowMs - prev < TOUCH_EVERY_MS) return false
  lastTouch.set(userId, nowMs)
  if (lastTouch.size > 5000) lastTouch.clear()
  try {
    await db`
      with p as (update public.profiles set last_seen_at = now() where id = ${userId} returning id)
      insert into public.activity_days (user_id, day, hits, first_at, last_at)
      select id, (now() at time zone 'Asia/Kuala_Lumpur')::date, 1, now(), now() from p
      on conflict (user_id, day) do update set hits = activity_days.hits + 1, last_at = now()`
    return true
  } catch {
    return false
  }
}

// ---------------------------------------------------------------- list

export const PeopleQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  filter: z.enum(['all', 'today', 'week', 'month', 'dormant', 'never', 'staff', 'suspended', 'mjiit', 'fai']).catch('all'),
  sort: z.enum(['active', 'joined', 'name']).catch('active'),
  limit: z.coerce.number().int().min(1).max(200).catch(100),
})
export type PeopleQuery = z.infer<typeof PeopleQuerySchema>

export interface Person {
  id: string; email: string; name: string | null; matric: string | null; faculty: string | null
  role: 'admin' | 'iss' | 'utm_staff' | 'student'; officeId: string | null
  disabled: boolean; joinedAt: string; lastActiveAt: string | null; lastSignInAt: string | null
  activeDays30: number; documents: number; requests: number; openRequests: number; authenticator: boolean
}

const KL_TODAY = `(now() at time zone 'Asia/Kuala_Lumpur')::date`

export async function listPeople(db: Sql, q: PeopleQuery): Promise<{ items: Person[]; counts: Record<string, number> }> {
  const term = q.q ? `%${q.q.replace(/[%_\\]/g, (m) => '\\' + m)}%` : null
  const rows = await db<Person[]>`
    with base as (
      select p.id, u.email, p.display_name as name, p.matric_no as matric, p.faculty, p.disabled,
        u.created_at as "joinedAt", u.last_sign_in_at as "lastSignInAt",
        greatest(p.last_seen_at, u.last_sign_in_at) as "lastActiveAt",
        case when exists (select 1 from public.admins a where a.user_id = p.id) then 'admin'
             else coalesce((select r.role from public.staff_roles r where r.user_id = p.id and r.status = 'active' order by r.role limit 1), 'student') end as role,
        (select r.office_id from public.staff_roles r where r.user_id = p.id and r.status = 'active' limit 1) as "officeId",
        (select count(*)::int from public.activity_days d where d.user_id = p.id and d.day > ${db.unsafe(KL_TODAY)} - 30) as "activeDays30",
        (select count(*)::int from public.obligations o where o.user_id = p.id) as documents,
        (select count(*)::int from public.cases c where c.student_id = p.id) as requests,
        (select count(*)::int from public.cases c where c.student_id = p.id and c.status in ('open','triage','awaiting_student','in_progress')) as "openRequests",
        exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified') as authenticator
      from public.profiles p join auth.users u on u.id = p.id
      where (${term}::text is null or u.email ilike ${term} or p.display_name ilike ${term} or p.matric_no ilike ${term})
    )
    select * from base
    where case ${q.filter}::text
      when 'today' then "lastActiveAt" >= (date_trunc('day', now() at time zone 'Asia/Kuala_Lumpur') at time zone 'Asia/Kuala_Lumpur')
      when 'week' then "lastActiveAt" > now() - interval '7 days'
      when 'month' then "lastActiveAt" > now() - interval '30 days'
      when 'dormant' then "lastActiveAt" <= now() - interval '30 days'
      when 'never' then "lastActiveAt" is null
      when 'staff' then role <> 'student'
      when 'suspended' then disabled
      when 'mjiit' then faculty = 'MJIIT'
      when 'fai' then faculty = 'FAI'
      else true end
    order by
      case when ${q.sort}::text = 'active' then "lastActiveAt" end desc nulls last,
      case when ${q.sort}::text = 'joined' then "joinedAt" end desc,
      case when ${q.sort}::text = 'name' then lower(coalesce(name, email)) end asc,
      email
    limit ${q.limit}`
  const [c] = await db<Record<string, number>[]>`
    select count(*)::int as all,
      count(*) filter (where greatest(p.last_seen_at, u.last_sign_in_at) >= (date_trunc('day', now() at time zone 'Asia/Kuala_Lumpur') at time zone 'Asia/Kuala_Lumpur'))::int as today,
      count(*) filter (where greatest(p.last_seen_at, u.last_sign_in_at) > now() - interval '7 days')::int as week,
      count(*) filter (where greatest(p.last_seen_at, u.last_sign_in_at) > now() - interval '30 days')::int as month,
      count(*) filter (where greatest(p.last_seen_at, u.last_sign_in_at) <= now() - interval '30 days')::int as dormant,
      count(*) filter (where greatest(p.last_seen_at, u.last_sign_in_at) is null)::int as never,
      count(*) filter (where exists (select 1 from public.admins a where a.user_id = p.id) or exists (select 1 from public.staff_roles r where r.user_id = p.id and r.status = 'active'))::int as staff,
      count(*) filter (where p.disabled)::int as suspended,
      count(*) filter (where p.faculty = 'MJIIT')::int as mjiit,
      count(*) filter (where p.faculty = 'FAI')::int as fai
    from public.profiles p join auth.users u on u.id = p.id`
  return { items: rows.map((r) => ({ ...r, joinedAt: iso(r.joinedAt)!, lastActiveAt: iso(r.lastActiveAt), lastSignInAt: iso(r.lastSignInAt) })), counts: c ?? {} }
}

const iso = (d: unknown): string | null => (d ? new Date(d as string).toISOString() : null)

// ---------------------------------------------------------------- one person

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function personDetail(db: Sql, id: string) {
  if (!UUID.test(id)) throw new ApiError('NOT_FOUND', 'User not found.')
  const { items } = await listPeople(db, { q: undefined, filter: 'all', sort: 'active', limit: 200 })
  const person = items.find((p) => p.id === id)
  if (!person) throw new ApiError('NOT_FOUND', 'User not found.')
  const [days, requests, audit, roles] = await Promise.all([
    db<{ day: string; hits: number }[]>`select day::text as day, hits from public.activity_days where user_id = ${id} and day > ${db.unsafe(KL_TODAY)} - 30 order by day`,
    db`select public_ref as ref, case_type as type, subject, status, created_at as "createdAt" from public.cases where student_id = ${id} order by created_at desc limit 10`,
    db`select l.action, l.at, coalesce(p.display_name, u.email) as actor, l.meta
       from public.audit_logs l left join auth.users u on u.id = l.actor left join public.profiles p on p.id = l.actor
       where l.target = ${id} order by l.at desc limit 15`,
    db`select role, office_id as "officeId", status, granted_at as "grantedAt", reason from public.staff_roles where user_id = ${id} order by granted_at desc`,
  ])
  return { person, days, requests, audit, roles }
}

// ---------------------------------------------------------------- activity summary for the Control Room

export interface Activity {
  now15m: number; today: number; week: number; month: number
  daily: Array<{ day: string; active: number }>
  recent: Array<{ id: string; name: string | null; email: string; role: string; at: string }>
  roles: { admin: number; iss: number; utm_staff: number; student: number }
}

export async function activitySummary(db: Sql): Promise<Activity> {
  const [k] = await db<Record<string, number>[]>`
    select
      count(*) filter (where p.last_seen_at > now() - interval '15 minutes')::int as now15m,
      count(*) filter (where greatest(p.last_seen_at, u.last_sign_in_at) >= (date_trunc('day', now() at time zone 'Asia/Kuala_Lumpur') at time zone 'Asia/Kuala_Lumpur'))::int as today,
      count(*) filter (where greatest(p.last_seen_at, u.last_sign_in_at) > now() - interval '7 days')::int as week,
      count(*) filter (where greatest(p.last_seen_at, u.last_sign_in_at) > now() - interval '30 days')::int as month
    from public.profiles p join auth.users u on u.id = p.id`
  const daily = await db<{ day: string; active: number }[]>`
    select g.day::date::text as day, coalesce(a.n, 0)::int as active
    from generate_series(${db.unsafe(KL_TODAY)} - 13, ${db.unsafe(KL_TODAY)}, interval '1 day') g(day)
    left join (select day, count(*) as n from public.activity_days group by day) a on a.day = g.day::date
    order by 1`.catch(() => [])
  const recent = await db<{ id: string; name: string | null; email: string; role: string; at: Date }[]>`
    select p.id, p.display_name as name, u.email,
      case when exists (select 1 from public.admins a where a.user_id = p.id) then 'admin'
           else coalesce((select r.role from public.staff_roles r where r.user_id = p.id and r.status = 'active' limit 1), 'student') end as role,
      greatest(p.last_seen_at, u.last_sign_in_at) as at
    from public.profiles p join auth.users u on u.id = p.id
    where greatest(p.last_seen_at, u.last_sign_in_at) is not null
    order by at desc limit 8`
  const [r] = await db<Record<string, number>[]>`
    select (select count(*)::int from public.admins) as admin,
      (select count(distinct user_id)::int from public.staff_roles where status = 'active' and role = 'iss') as iss,
      (select count(distinct user_id)::int from public.staff_roles where status = 'active' and role = 'utm_staff') as utm_staff,
      (select count(*)::int from public.profiles) as total`
  const staff = (r?.admin ?? 0) + (r?.iss ?? 0) + (r?.utm_staff ?? 0)
  return {
    now15m: k?.now15m ?? 0, today: k?.today ?? 0, week: k?.week ?? 0, month: k?.month ?? 0,
    daily,
    recent: recent.map((x) => ({ ...x, at: new Date(x.at).toISOString() })),
    roles: { admin: r?.admin ?? 0, iss: r?.iss ?? 0, utm_staff: r?.utm_staff ?? 0, student: Math.max(0, (r?.total ?? 0) - staff) },
  }
}

// ---------------------------------------------------------------- what students use

export interface UsageRow { key: string; views7: number; visitors7: number; views30: number; prev7: number }
export interface Usage {
  today: { views: number; visitors: number }
  week: { views: number; visitors: number }
  daily: Array<{ day: string; views: number; visitors: number }>
  pages: UsageRow[]
  features: UsageRow[]
}

/** Anonymous page and feature counts from the usage beacon. Visitors are distinct per day. */
export async function usageSummary(db: Sql): Promise<Usage> {
  const rows = (name: string) => db<UsageRow[]>`
    select props->>'key' as key,
      count(*) filter (where day > ${db.unsafe(KL_TODAY)} - 7)::int as views7,
      count(distinct (day, anon_id)) filter (where day > ${db.unsafe(KL_TODAY)} - 7)::int as visitors7,
      count(*)::int as views30,
      count(*) filter (where day <= ${db.unsafe(KL_TODAY)} - 7 and day > ${db.unsafe(KL_TODAY)} - 14)::int as prev7
    from public.events
    where name = ${name} and day > ${db.unsafe(KL_TODAY)} - 30 and props ? 'key'
    group by 1 order by views30 desc, key limit 25`
  const [pages, features, daily, totals] = await Promise.all([
    rows('page_view'),
    rows('feature_use'),
    db<{ day: string; views: number; visitors: number }[]>`
      select g.day::date::text as day, coalesce(e.views, 0)::int as views, coalesce(e.visitors, 0)::int as visitors
      from generate_series(${db.unsafe(KL_TODAY)} - 13, ${db.unsafe(KL_TODAY)}, interval '1 day') g(day)
      left join (select day, count(*) as views, count(distinct anon_id) as visitors from public.events where name = 'page_view' and day > ${db.unsafe(KL_TODAY)} - 14 group by day) e on e.day = g.day::date
      order by 1`,
    db<{ tv: number; tu: number; wv: number; wu: number }[]>`
      select count(*) filter (where day = ${db.unsafe(KL_TODAY)})::int as tv,
        count(distinct anon_id) filter (where day = ${db.unsafe(KL_TODAY)})::int as tu,
        count(*)::int as wv, count(distinct (day, anon_id))::int as wu
      from public.events where name = 'page_view' and day > ${db.unsafe(KL_TODAY)} - 7`,
  ])
  const t = totals[0]
  return { today: { views: t?.tv ?? 0, visitors: t?.tu ?? 0 }, week: { views: t?.wv ?? 0, visitors: t?.wu ?? 0 }, daily, pages, features }
}
