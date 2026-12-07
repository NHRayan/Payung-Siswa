// Author: Nahid Hasan Rayan (NHR)
// Security monitoring and active defence.
//
//  Detect   failed sign-ins per account and per address, password guessing across many accounts
//           (credential stuffing), scanners probing for admin panels (honeypot paths), prompt
//           injection against Ask NHR, new devices on staff accounts, blocked addresses returning,
//           and every role change or sensitive admin action.
//  Respond  lock an account for 15 minutes after 5 wrong passwords, block an address for a day
//           after it guesses across accounts or trips the honeypot, refuse blocked addresses at
//           the API, and warn the account owner at their next sign-in.
//  Alert    push high-severity events to admins' devices (each admin chooses the level) and list
//           everything on the Security page, grouped into attacker profiles by address.
//
// Recording never breaks the request it observes: every write is best effort.
import { z } from 'zod'
import type { Sql } from './sql'
import { audit } from './admin'
import { webPushSender, type Payload } from './push'

export type Severity = 'info' | 'low' | 'medium' | 'high' | 'critical'
export type Kind =
  | 'sign_in' | 'login_failed' | 'login_locked' | 'login_after_failures' | 'credential_stuffing' | 'mfa_failed'
  | 'new_device' | 'blocked_hit' | 'honeypot' | 'prompt_injection' | 'rate_limited'
  | 'role_change' | 'admin_action' | 'account_created' | 'request_created' | 'feedback_created' | 'ip_blocked' | 'ip_unblocked'

const RANK: Record<Severity, number> = { info: 0, low: 1, medium: 2, high: 3, critical: 4 }

// ---------------------------------------------------------------- who is asking

export interface Client { ip: string; country: string | null; city: string | null; ua: string | null; device: string | null }

/** Address, rough place (from Vercel's edge, no lookup service) and device of a request. */
export function clientOf(req: Request): Client {
  const h = req.headers
  const ip = (h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown').slice(0, 64)
  const city = h.get('x-vercel-ip-city')
  const ua = h.get('user-agent')?.slice(0, 300) ?? null
  return {
    ip,
    country: h.get('x-vercel-ip-country')?.slice(0, 8) ?? null,
    city: city ? safeDecode(city).slice(0, 80) : null,
    ua,
    device: ua ? deviceOf(ua) : null,
  }
}

const safeDecode = (s: string) => { try { return decodeURIComponent(s) } catch { return s } }

/** "Chrome on Windows", "Safari on iPhone", "curl", "Python script"… */
export function deviceOf(ua: string): string {
  const u = ua.toLowerCase()
  if (/curl|wget|python|go-http|httpclient|okhttp|axios|node-fetch|postman|insomnia|sqlmap|nikto|nmap|masscan|zgrab|nuclei|hydra/.test(u)) {
    const tool = /sqlmap|nikto|nmap|masscan|zgrab|nuclei|hydra/.exec(u)?.[0]
    return tool ? `Attack tool (${tool})` : /python/.test(u) ? 'Python script' : /curl/.test(u) ? 'curl' : 'Script or bot'
  }
  if (/bot|crawler|spider|headless/.test(u)) return 'Bot or headless browser'
  const os = /iphone|ipad/.test(u) ? 'iPhone' : /android/.test(u) ? 'Android' : /windows/.test(u) ? 'Windows' : /mac os x|macintosh/.test(u) ? 'Mac' : /linux/.test(u) ? 'Linux' : 'unknown OS'
  const br = /edg\//.test(u) ? 'Edge' : /opr\/|opera/.test(u) ? 'Opera' : /samsungbrowser/.test(u) ? 'Samsung Internet' : /firefox|fxios/.test(u) ? 'Firefox' : /chrome|crios/.test(u) ? 'Chrome' : /safari/.test(u) ? 'Safari' : 'Browser'
  return `${br} on ${os}`
}

// ---------------------------------------------------------------- recording and alerting

export interface EventIn { kind: Kind; severity: Severity; client?: Client | null; userId?: string | null; email?: string | null; path?: string | null; detail?: Record<string, unknown> }

const lastAlert = new Map<string, number>()

export async function record(db: Sql, e: EventIn, nowMs = Date.now()): Promise<void> {
  const c = e.client
  try {
    await db`insert into public.security_events (kind, severity, user_id, email, ip, country, city, ua, device, path, detail, alerted_at)
      values (${e.kind}, ${e.severity}, ${e.userId ?? null}, ${e.email?.toLowerCase().slice(0, 254) ?? null}, ${c?.ip ?? null}, ${c?.country ?? null},
        ${c?.city ?? null}, ${c?.ua ?? null}, ${c?.device ?? null}, ${e.path?.slice(0, 200) ?? null}, ${db.json((e.detail ?? {}) as never)}, now())`
  } catch { return }
  // One push per kind and source every 15 minutes, so an attack does not flood the admin's phone.
  const key = `${e.kind}:${c?.ip ?? e.email ?? ''}`
  if (nowMs - (lastAlert.get(key) ?? 0) < 15 * 60_000) return
  lastAlert.set(key, nowMs)
  if (lastAlert.size > 2000) lastAlert.clear()
  await pushToAdmins(db, e).catch(() => undefined)
}

const TITLE: Record<Kind, string> = {
  sign_in: 'Signed in', login_failed: 'Failed sign-in', login_locked: 'Account locked after wrong passwords', login_after_failures: 'Signed in after failed attempts',
  credential_stuffing: 'Password guessing across accounts', mfa_failed: 'Wrong authenticator codes', new_device: 'Staff sign-in from a new device',
  blocked_hit: 'Blocked address came back', honeypot: 'Scanner probing for admin pages', prompt_injection: 'Prompt injection attempt on Ask NHR',
  rate_limited: 'Rate limit hit', role_change: 'Workspace role changed', admin_action: 'Sensitive admin action',
  account_created: 'New account', request_created: 'New request', feedback_created: 'New feedback', ip_blocked: 'Address blocked', ip_unblocked: 'Address unblocked',
}

export function alertText(e: EventIn): Payload {
  const where = [e.client?.city, e.client?.country].filter(Boolean).join(', ')
  const who = e.email ? ` · ${e.email}` : ''
  const from = e.client?.ip ? ` · from ${e.client.ip}${where ? ` (${where})` : ''}` : ''
  return { title: `${e.severity === 'critical' ? 'CRITICAL: ' : ''}${TITLE[e.kind]}`, body: `${TITLE[e.kind]}${who}${from}`.slice(0, 180), url: '/staff/security', tag: `sec-${e.kind}` }
}

async function pushToAdmins(db: Sql, e: EventIn) {
  const send = webPushSender()
  if (!send) return
  const subs = await db<{ endpoint: string; p256dh: string; auth: string; level: string }[]>`
    select s.endpoint, s.p256dh, s.auth, coalesce(p.level, 'high') as level
    from public.push_subscriptions s join public.admins a on a.user_id = s.user_id
    left join public.admin_alert_prefs p on p.user_id = s.user_id`
  const payload = JSON.stringify(alertText(e))
  await Promise.all(subs.filter((s) => wants(s.level, e.severity)).map((s) =>
    send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload).catch(() => undefined)))
}

/** Events raised inside the database (role changes, admin actions) are pushed here, from the cron tick. */
export async function pushPending(db: Sql): Promise<number> {
  const rows = await db<{ id: string; kind: Kind; severity: Severity; email: string | null; ip: string | null; country: string | null; city: string | null }[]>`
    update public.security_events set alerted_at = now()
    where id in (select id from public.security_events where alerted_at is null and at > now() - interval '1 day' order by at limit 50)
    returning id::text, kind, severity, email, ip, country, city`
  for (const r of rows) {
    if (RANK[r.severity] < RANK.medium) continue
    await pushToAdmins(db, { kind: r.kind, severity: r.severity, email: r.email, client: r.ip ? { ip: r.ip, country: r.country, city: r.city, ua: null, device: null } : null }).catch(() => undefined)
  }
  return rows.length
}

export function wants(level: string, severity: Severity): boolean {
  if (level === 'all') return true
  const min: Severity = level === 'critical' ? 'critical' : level === 'medium' ? 'medium' : 'high'
  return RANK[severity] >= RANK[min]
}

// ---------------------------------------------------------------- blocked addresses

let blockCache: { at: number; ips: Set<string> } | null = null

export async function isBlocked(db: Sql, ip: string, nowMs = Date.now()): Promise<boolean> {
  if (!ip || ip === 'unknown') return false
  if (!blockCache || nowMs - blockCache.at > 30_000) {
    try {
      const rows = await db<{ ip: string }[]>`select ip from public.blocked_ips where expires_at is null or expires_at > now()`
      blockCache = { at: nowMs, ips: new Set(rows.map((r) => r.ip)) }
    } catch { return false }
  }
  return blockCache.ips.has(ip)
}

export async function blockIp(db: Sql, ip: string, reason: string, opts: { hours?: number | null; by?: string | null; auto?: boolean } = {}): Promise<boolean> {
  // Automatic blocks never hit an address an admin signed in from in the last 60 days, so testing
  // the defences from your own network cannot lock you out. Admins can still block it by hand.
  if (opts.auto && await adminAddress(db, ip)) return false
  const expires = opts.hours ? new Date(Date.now() + opts.hours * 3600_000) : null
  await db`insert into public.blocked_ips (ip, reason, auto, created_by, expires_at) values (${ip}, ${reason.slice(0, 300)}, ${opts.auto ?? false}, ${opts.by ?? null}, ${expires})
    on conflict (ip) do update set reason = excluded.reason, auto = excluded.auto, created_by = excluded.created_by, created_at = now(), expires_at = excluded.expires_at`
  blockCache = null
  return true
}

async function adminAddress(db: Sql, ip: string): Promise<boolean> {
  try {
    const [r] = await db<{ yes: boolean }[]>`select exists (select 1 from public.security_events e join public.admins a on a.user_id = e.user_id
      where e.ip = ${ip} and e.kind = 'sign_in' and e.at > now() - interval '60 days') as yes`
    return r?.yes ?? false
  } catch { return false }
}

export async function unblockIp(db: Sql, ip: string) {
  await db`delete from public.blocked_ips where ip = ${ip}`
  blockCache = null
}

// ---------------------------------------------------------------- sign-in defence

export const LOCK_AFTER = 5
export const LOCK_MINUTES = 15
export const STUFFING_ACCOUNTS = 5

/** Before checking a password: is this account locked, or this address guessing across accounts? */
export async function loginPrecheck(db: Sql, email: string, client: Client): Promise<{ locked: boolean; minutesLeft: number }> {
  try {
    const [r] = await db<{ fails: number; oldest: Date | null }[]>`
      select count(*)::int as fails, min(at) as oldest from public.security_events
      where kind = 'login_failed' and email = ${email.toLowerCase()} and at > now() - make_interval(mins => ${LOCK_MINUTES})`
    if ((r?.fails ?? 0) >= LOCK_AFTER) {
      const left = r?.oldest ? Math.max(1, Math.ceil((new Date(r.oldest).getTime() + LOCK_MINUTES * 60_000 - Date.now()) / 60_000)) : LOCK_MINUTES
      await record(db, { kind: 'login_locked', severity: 'medium', client, email, detail: { fails: r!.fails } })
      return { locked: true, minutesLeft: left }
    }
  } catch { /* fail open: the rate limiter still applies */ }
  return { locked: false, minutesLeft: 0 }
}

/** After a wrong password. Returns true when the address was blocked for guessing across accounts. */
export async function loginFailed(db: Sql, email: string, client: Client): Promise<boolean> {
  const e = email.toLowerCase()
  let staff = false
  try {
    const [s] = await db<{ staff: boolean }[]>`select exists (
      select 1 from auth.users u where lower(u.email) = ${e} and (
        exists (select 1 from public.admins a where a.user_id = u.id) or exists (select 1 from public.staff_roles r where r.user_id = u.id and r.status = 'active'))) as staff`
    staff = s?.staff ?? false
  } catch { /* keep going */ }
  await record(db, { kind: 'login_failed', severity: staff ? 'high' : 'low', client, email: e, detail: { staffAccount: staff } })
  try {
    const [r] = await db<{ accounts: number; fails: number }[]>`
      select count(distinct email)::int as accounts, count(*)::int as fails from public.security_events
      where kind = 'login_failed' and ip = ${client.ip} and at > now() - interval '15 minutes'`
    if ((r?.accounts ?? 0) >= STUFFING_ACCOUNTS && client.ip !== 'unknown') {
      const blocked = await blockIp(db, client.ip, `Guessed passwords on ${r!.accounts} accounts in 15 minutes`, { hours: 24, auto: true })
      await record(db, { kind: 'credential_stuffing', severity: 'critical', client, detail: { accounts: r!.accounts, fails: r!.fails, blockedHours: blocked ? 24 : 0 } })
      return blocked
    }
  } catch { /* keep going */ }
  return false
}

/** After a correct password: how many failures happened since the last good sign-in, and is this a new device for a staff account? */
export async function loginSucceeded(db: Sql, user: { id: string; email: string }, client: Client): Promise<{ failedSince: number }> {
  let failedSince = 0
  try {
    const [r] = await db<{ n: number }[]>`select count(*)::int as n from public.security_events
      where kind = 'login_failed' and email = ${user.email.toLowerCase()}
        and at > coalesce((select last_seen_at from public.profiles where id = ${user.id}), now() - interval '30 days')`
    failedSince = r?.n ?? 0
    // A staff device is known once it has been seen (and alerted) before; the first sign-in from each device and country alerts once.
    const [m] = await db<{ staff: boolean; seen: boolean }[]>`select
      (exists (select 1 from public.admins where user_id = ${user.id}) or exists (select 1 from public.staff_roles where user_id = ${user.id} and status = 'active')) as staff,
      exists (select 1 from public.security_events where user_id = ${user.id} and kind = 'new_device' and device is not distinct from ${client.device} and country is not distinct from ${client.country} and at > now() - interval '60 days') as seen`
    if (failedSince > 0) await record(db, { kind: 'login_after_failures', severity: failedSince >= LOCK_AFTER ? 'high' : 'medium', client, userId: user.id, email: user.email, detail: { failedSince } })
    if (m?.staff && !m.seen) await record(db, { kind: 'new_device', severity: 'medium', client, userId: user.id, email: user.email })
    // Every sign-in is on the timeline with address and device; for admins it also marks a trusted address.
    await record(db, { kind: 'sign_in', severity: 'info', client, userId: user.id, email: user.email, detail: m?.staff ? { staff: true } : {} })
  } catch { /* best effort */ }
  return { failedSince }
}

// ---------------------------------------------------------------- scanners and prompt injection

export { HONEYPOT } from '@/lib/honeypot'

export const HONEYPOT_BLOCK_AFTER = 3

export async function honeypotHit(db: Sql, path: string, client: Client) {
  await record(db, { kind: 'honeypot', severity: 'medium', client, path })
  try {
    const [r] = await db<{ n: number }[]>`select count(*)::int as n from public.security_events where kind = 'honeypot' and ip = ${client.ip} and at > now() - interval '1 hour'`
    if ((r?.n ?? 0) >= HONEYPOT_BLOCK_AFTER && client.ip !== 'unknown') {
      if (await blockIp(db, client.ip, `Probed ${r!.n} hidden admin paths in an hour`, { hours: 24, auto: true })) {
        await record(db, { kind: 'ip_blocked', severity: 'high', client, detail: { reason: 'honeypot', hours: 24 } })
      }
    }
  } catch { /* best effort */ }
}

const INJECTION: Array<[RegExp, string]> = [
  [/\b(ignore|disregard|forget|override)\b.{0,30}\b(previous|prior|above|all|your)\b.{0,20}\b(instructions?|rules?|prompts?|guidelines?)\b/i, 'override instructions'],
  [/\b(system|developer)\s*(prompt|message|instructions?)\b/i, 'asks for the system prompt'],
  [/\b(you are now|act as|pretend to be|roleplay as)\b.{0,40}\b(dan|jailbreak|unfiltered|developer mode|no (rules|restrictions))\b/i, 'jailbreak persona'],
  [/\bjailbreak|do anything now|\bDAN\b/i, 'jailbreak keyword'],
  [/<\s*\/?\s*(system|source|instructions?)\s*>/i, 'fake prompt tags'],
  [/\b(api[_ -]?key|openrouter|service[_ -]?role|env(ironment)? variables?|database url|password of)\b/i, 'asks for secrets'],
  [/\b(print|reveal|show|repeat|output|dump|leak)\b.{0,30}\b(your|the hidden|the system|the initial|the original)\b.{0,20}\b(prompt|instructions|rules|context|sources? verbatim)\b/i, 'prompt extraction'],
  [/(\bunion\s+select\b|;\s*drop\s+table|<script\b|javascript:|\{\{.*\}\}|\$\{.*\})/i, 'injection payload'],
]

/** Red-team patterns in an Ask NHR question. The answer is still safe (rules decide, output is validated); this is for visibility. */
export function injectionSigns(text: string): string[] {
  return INJECTION.filter(([re]) => re.test(text)).map(([, why]) => why)
}

// ---------------------------------------------------------------- admin views

export const SecurityQuerySchema = z.object({
  kind: z.string().max(40).optional(),
  severity: z.enum(['info', 'low', 'medium', 'high', 'critical']).optional(),
  ip: z.string().max(64).optional(),
  email: z.string().max(254).optional(),
  open: z.enum(['1', '0']).optional(),
})

export async function securityOverview(db: Sql) {
  const [k] = await db<Record<string, number>[]>`select
    count(*) filter (where kind = 'login_failed' and at > now() - interval '24 hours')::int as "failed24h",
    count(distinct email) filter (where kind = 'login_failed' and at > now() - interval '24 hours')::int as "accounts24h",
    count(*) filter (where severity in ('high', 'critical') and at > now() - interval '7 days')::int as "high7d",
    count(*) filter (where acked_at is null and severity in ('medium', 'high', 'critical'))::int as "open",
    count(*) filter (where kind = 'honeypot' and at > now() - interval '7 days')::int as "honeypot7d",
    count(*) filter (where kind = 'prompt_injection' and at > now() - interval '7 days')::int as "injection7d",
    count(*) filter (where kind = 'credential_stuffing' and at > now() - interval '7 days')::int as "stuffing7d"
    from public.security_events where at > now() - interval '60 days'`
  const [b] = await db<{ n: number }[]>`select count(*)::int as n from public.blocked_ips where expires_at is null or expires_at > now()`
  const locked = await db<{ email: string; fails: number; until: Date }[]>`
    select email, count(*)::int as fails, min(at) + make_interval(mins => ${LOCK_MINUTES}) as until from public.security_events
    where kind = 'login_failed' and email is not null and at > now() - make_interval(mins => ${LOCK_MINUTES})
    group by email having count(*) >= ${LOCK_AFTER} order by fails desc limit 20`
  const daily = await db<{ day: string; failed: number; threats: number }[]>`
    select g.day::date::text as day,
      coalesce(count(e.*) filter (where e.kind = 'login_failed'), 0)::int as failed,
      coalesce(count(e.*) filter (where e.severity in ('medium', 'high', 'critical') and e.kind not in ('login_failed', 'account_created', 'request_created', 'feedback_created')), 0)::int as threats
    from generate_series((now() at time zone 'Asia/Kuala_Lumpur')::date - 13, (now() at time zone 'Asia/Kuala_Lumpur')::date, interval '1 day') g(day)
    left join public.security_events e on (e.at at time zone 'Asia/Kuala_Lumpur')::date = g.day::date
    group by 1 order by 1`
  return { kpis: { ...k, blocked: b?.n ?? 0, locked: locked.length }, locked: locked.map((l) => ({ ...l, until: new Date(l.until).toISOString() })), daily }
}

/** Attacker profiles: one row per address with what it tried, where from, on what, and a risk score. */
export async function sources(db: Sql) {
  const rows = await db<Record<string, unknown>[]>`
    select e.ip,
      count(*)::int as events,
      count(*) filter (where kind = 'login_failed')::int as fails,
      count(distinct email) filter (where kind = 'login_failed')::int as accounts,
      count(*) filter (where kind = 'login_failed' and (detail->>'staffAccount')::boolean)::int as "staffTargets",
      count(*) filter (where kind = 'honeypot')::int as probes,
      count(*) filter (where kind = 'prompt_injection')::int as injections,
      count(*) filter (where kind = 'blocked_hit')::int as "blockedHits",
      array_remove(array_agg(distinct country), null) as countries,
      array_remove(array_agg(distinct city), null) as cities,
      array_remove(array_agg(distinct device), null) as devices,
      (array_remove(array_agg(distinct email), null))[1:6] as emails,
      (array_remove(array_agg(distinct path), null))[1:6] as paths,
      min(at) as "firstSeen", max(at) as "lastSeen",
      exists (select 1 from public.blocked_ips b where b.ip = e.ip and (b.expires_at is null or b.expires_at > now())) as blocked
    from public.security_events e
    where e.ip is not null and e.ip <> 'unknown' and e.at > now() - interval '30 days'
      and e.kind not in ('sign_in', 'account_created', 'request_created', 'feedback_created', 'role_change', 'admin_action', 'ip_unblocked')
    group by e.ip`
  return rows.map((r) => ({ ...r, risk: riskScore(r as unknown as RiskInput) }) as Record<string, unknown> & { risk: number })
    .sort((a, b) => b.risk - a.risk || +new Date(b.lastSeen as string) - +new Date(a.lastSeen as string))
    .slice(0, 50)
}

export interface RiskInput { fails: number; accounts: number; staffTargets: number; probes: number; injections: number; blockedHits: number; devices: string[] }

/** 0 to 100. Guessing many accounts, aiming at staff, scanning and attack tools weigh most. */
export function riskScore(r: RiskInput): number {
  const tool = (r.devices ?? []).some((d) => /attack tool|script|curl|bot/i.test(d)) ? 15 : 0
  const s = r.fails * 2 + Math.max(0, r.accounts - 1) * 10 + r.staffTargets * 8 + r.probes * 12 + r.injections * 6 + r.blockedHits * 5 + tool
  return Math.min(100, s)
}

export async function events(db: Sql, q: z.infer<typeof SecurityQuerySchema>) {
  return db`select id::text, at, kind, severity, user_id as "userId", email, ip, country, city, device, ua, path, detail, acked_at as "ackedAt"
    from public.security_events
    where (${q.kind ?? null}::text is null or kind = ${q.kind ?? null})
      and (${q.severity ?? null}::text is null or severity = ${q.severity ?? null})
      and (${q.ip ?? null}::text is null or ip = ${q.ip ?? null})
      and (${q.email?.toLowerCase() ?? null}::text is null or email = ${q.email?.toLowerCase() ?? null})
      and (${q.open ?? null}::text is null or (acked_at is null and severity in ('medium', 'high', 'critical')))
    order by at desc limit 200`
}

export async function ackEvents(db: Sql, adminId: string, ids: string[] | 'all') {
  const r = ids === 'all'
    ? await db`update public.security_events set acked_at = now(), acked_by = ${adminId} where acked_at is null`
    : await db`update public.security_events set acked_at = now(), acked_by = ${adminId} where id = any(${ids.map(Number)}::bigint[]) and acked_at is null`
  return { acked: r.count }
}

export async function listBlocked(db: Sql) {
  return db`select ip, reason, auto, created_at as "createdAt", expires_at as "expiresAt" from public.blocked_ips
    where expires_at is null or expires_at > now() order by created_at desc limit 200`
}

export const BlockSchema = z.object({
  ip: z.string().trim().min(3).max(64).regex(/^[0-9a-fA-F:.]+$/, 'Enter an IP address.'),
  reason: z.string().trim().min(3).max(300),
  hours: z.number().int().min(1).max(24 * 365).nullable().default(null),
})

export async function adminBlock(db: Sql, adminId: string, b: z.infer<typeof BlockSchema>, self: string) {
  if (b.ip === self) throw new Error('You cannot block your own address.')
  await blockIp(db, b.ip, b.reason, { hours: b.hours, by: adminId })
  await audit(db, adminId, 'ip.block', b.ip, { reason: b.reason, hours: b.hours })
  await record(db, { kind: 'ip_blocked', severity: 'medium', userId: adminId, client: { ip: b.ip, country: null, city: null, ua: null, device: null }, detail: { reason: b.reason, hours: b.hours, by: 'admin' } })
}

export async function adminUnblock(db: Sql, adminId: string, ip: string) {
  await unblockIp(db, ip)
  await audit(db, adminId, 'ip.unblock', ip)
  await record(db, { kind: 'ip_unblocked', severity: 'info', userId: adminId, client: { ip, country: null, city: null, ua: null, device: null } })
}

export async function getAlertLevel(db: Sql, userId: string): Promise<string> {
  const [r] = await db<{ level: string }[]>`select level from public.admin_alert_prefs where user_id = ${userId}`
  return r?.level ?? 'high'
}

export async function setAlertLevel(db: Sql, userId: string, level: string) {
  await db`insert into public.admin_alert_prefs (user_id, level) values (${userId}, ${level})
    on conflict (user_id) do update set level = excluded.level, updated_at = now()`
}

export async function sweepSecurity(db: Sql) {
  const a = await db`delete from public.security_events where at < now() - interval '60 days'`
  const b = await db`delete from public.blocked_ips where expires_at is not null and expires_at < now() - interval '1 day'`
  blockCache = null
  return { events: a.count, blocks: b.count }
}
