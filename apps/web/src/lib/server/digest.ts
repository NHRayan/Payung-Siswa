// Author: Nahid Hasan Rayan (NHR)
// The owner digest: one email per day at most, and only when something needs
// attention. Every condition is checked live; quiet days send nothing.
import type { Sql } from './sql'

export interface DigestInputs {
  newErrorGroups: number
  failedSteps: number
  cronAgeHours: number
  dbUsagePct: number
  emailBudgetPct: number
  bouncePct: number
  staleRulesDays: number
}

export interface DigestQuery {
  newErrorGroups: number
  failedSteps: number
  cronAgeHours: number
  dbBytes: number
  sentToday: number
  budget: number
  bounced: number
  sentTotal: number
  ruleSetAgeDays: number | null
}

/** The alert lines, in the spec's priority order. Empty array means a quiet day. */
export function digestAlerts(i: DigestInputs): string[] {
  const alerts: string[] = []
  if (i.newErrorGroups > 0) alerts.push(`${i.newErrorGroups} new error group(s) in the last 24 h`)
  if (i.failedSteps > 0) alerts.push(`${i.failedSteps} cron step(s) failed on the last tick`)
  if (i.cronAgeHours > 26) alerts.push(`cron has not run for ${Math.round(i.cronAgeHours)} h`)
  if (i.dbUsagePct > 70) alerts.push(`database at ${Math.round(i.dbUsagePct)}% of the 500 MB free tier`)
  if (i.emailBudgetPct > 80) alerts.push(`email budget at ${Math.round(i.emailBudgetPct)}% of the daily cap`)
  if (i.bouncePct > 5) alerts.push(`bounce rate at ${i.bouncePct}%`)
  if (i.staleRulesDays > 30) alerts.push(`rule set is ${i.staleRulesDays} days old (stale window)`)
  return alerts
}

export async function collectDigest(db: Sql, nowMs: number): Promise<DigestQuery> {
  const [errors] = await db<{ n: number }[]>`
    select count(*)::int as n from public.error_groups where first_seen > now() - interval '24 hours'`
  const [steps] = await db<{ n: number }[]>`
    select count(*)::int as n from public.job_runs
    where started_at > now() - interval '2 hours' and ok = false`
  const [cron] = await db<{ started_at: Date | null }[]>`
    select max(started_at) as started_at from public.job_runs where step = 'tick' and ok`
  const [dbRow] = await db<{ bytes: number }[]>`select pg_database_size(current_database())::bigint as bytes`
  const [email] = await db<{ sent_today: number; bounced: number; total: number }[]>`
    select
      (select count(*)::int from public.email_outbox where sent_at::date = current_date) as sent_today,
      (select count(*)::int from public.email_outbox where status = 'bounced') as bounced,
      (select count(*)::int from public.email_outbox where status in ('sent','delivered','bounced')) as total`
  const [budget] = await db<{ n: number }[]>`
    select coalesce((value ->> 0)::int, 250) as n from public.app_settings where key = 'email_daily_budget'`
  const [rule] = await db<{ days: number | null }[]>`
    select extract(day from now() - max(published_at))::int as days from public.rule_sets`
  const lastCronAt = cron?.started_at ?? null
  return {
    newErrorGroups: errors?.n ?? 0,
    failedSteps: steps?.n ?? 0,
    cronAgeHours: lastCronAt ? Math.max(0, (nowMs - new Date(lastCronAt).getTime()) / 3_600_000) : 999,
    dbBytes: Number(dbRow?.bytes ?? 0),
    sentToday: email?.sent_today ?? 0,
    budget: budget?.n ?? 250,
    bounced: email?.bounced ?? 0,
    sentTotal: email?.total ?? 0,
    ruleSetAgeDays: rule?.days ?? null,
  }
}

export interface DigestDecision {
  shouldSend: boolean
  body: string
}

/** Pure decision: alert lines plus the at-most-once-a-day gate. */
export function decideDigest(q: DigestQuery, alreadySentToday: boolean): DigestDecision {
  const inputs: DigestInputs = {
    newErrorGroups: q.newErrorGroups,
    failedSteps: q.failedSteps,
    cronAgeHours: q.cronAgeHours,
    dbUsagePct: (q.dbBytes / (500 * 1024 * 1024)) * 100,
    emailBudgetPct: q.budget > 0 ? (q.sentToday / q.budget) * 100 : 0,
    bouncePct: q.sentTotal > 0 ? (q.bounced / q.sentTotal) * 100 : 0,
    staleRulesDays: q.ruleSetAgeDays ?? 999,
  }
  const alerts = digestAlerts(inputs)
  if (alerts.length === 0 || alreadySentToday) return { shouldSend: false, body: '' }
  return { shouldSend: true, body: alerts.join('\n') }
}
