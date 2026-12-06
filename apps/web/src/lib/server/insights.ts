// Author: Nahid Hasan Rayan (NHR)
// The Control Room: what is happening, what needs a person, and whether the system is healthy.
// Every number comes from a real table. Rates hide until there are enough answers to mean
// something, so a single student is never identifiable from a percentage.
import type { Sql } from './sql'
import { env } from './env'
import { mailChannel } from './mailer'
import { pushKeys } from './push'

export const MIN_COHORT = 5
const OPEN = ['open', 'triage', 'awaiting_student', 'in_progress']

export interface Insights {
  generatedAt: string
  kpis: {
    accounts: number; newAccounts7d: number; active7d: number
    openRequests: number; overdueRequests: number; medianFirstReplyHours: number | null
    questions7d: number; aiShare: number | null; helpfulRate: number | null; feedbackCount: number
    pushDevices: number
  }
  days: Array<{ day: string; accounts: number; questions: number; requests: number }>
  ask: { calls14d: number; ai: number; offline: number; providerErrors: number; byIntent: Array<{ intent: string; n: number }>; unhelpful14d: number }
  attention: Array<{ level: 'urgent' | 'warn' | 'info'; title: string; detail: string; href: string | null }>
  health: {
    db: { ok: boolean; latencyMs: number }
    cron: { at: string; ok: boolean; ageHours: number } | null
    mail: 'smtp' | 'brevo' | 'none'
    ai: { configured: boolean; usedToday: number; cap: number }
    push: { configured: boolean; devices: number; sent7d: number }
    openErrors: number
    openProblems: number
    release: string
  }
}

const KL_MIDNIGHT = `(date_trunc('day', now() at time zone 'Asia/Kuala_Lumpur') at time zone 'Asia/Kuala_Lumpur')`

export async function getInsights(db: Sql, nowMs = Date.now()): Promise<Insights> {
  const t0 = performance.now()
  await db`select 1`
  const dbMs = Math.max(1, Math.round(performance.now() - t0))

  const [k] = await db<Record<string, number | null>[]>`
    select
      (select count(*)::int from auth.users) as accounts,
      (select count(*)::int from auth.users where created_at > now() - interval '7 days') as new7d,
      (select count(*)::int from auth.users u left join public.profiles p on p.id = u.id
        where greatest(u.last_sign_in_at, p.last_seen_at) > now() - interval '7 days') as active7d,
      (select count(*)::int from public.cases where status = any(${OPEN})) as open_requests,
      (select count(*)::int from public.cases c where c.status = any(${OPEN}) and c.created_at < now() - interval '24 hours'
        and not exists (select 1 from public.case_messages m where m.case_id = c.id and m.sender_role <> 'student' and m.visibility = 'student')) as overdue,
      (select percentile_cont(0.5) within group (order by extract(epoch from (r.first_reply - c.created_at)) / 3600)
        from public.cases c
        cross join lateral (select min(m.created_at) as first_reply from public.case_messages m
          where m.case_id = c.id and m.sender_role <> 'student' and m.visibility = 'student') r
        where r.first_reply is not null and c.created_at > now() - interval '30 days') as median_reply_h,
      (select count(*)::int from public.ai_calls where at > now() - interval '7 days') as q7,
      (select count(*)::int from public.ai_calls where at > now() - interval '7 days' and mode = 'ai') as q7_ai,
      (select count(*)::int from public.assistant_feedback where created_at > now() - interval '30 days') as fb_n,
      (select count(*)::int from public.assistant_feedback where created_at > now() - interval '30 days' and helpful) as fb_yes,
      (select count(*)::int from public.push_subscriptions) as push_devices,
      (select count(*)::int from public.push_sent where sent_at > now() - interval '7 days') as push_sent7d,
      (select count(*)::int from public.ai_calls where provider = 'openrouter' and at >= ${db.unsafe(KL_MIDNIGHT)}) as ai_today,
      (select count(*)::int from public.error_groups where status = 'open') as open_errors,
      (select count(*)::int from public.problem_reports where status = 'open') as open_problems,
      (select count(*)::int from public.security_events where acked_at is null and severity in ('high', 'critical')) as sec_high,
      (select count(*)::int from public.security_events where acked_at is null and severity = 'medium') as sec_medium`

  const days = await db<{ day: string; accounts: number; questions: number; requests: number }[]>`
    with d as (select generate_series((now() at time zone 'Asia/Kuala_Lumpur')::date - 13, (now() at time zone 'Asia/Kuala_Lumpur')::date, '1 day')::date as day)
    select d.day::text as day,
      (select count(*)::int from auth.users u where (u.created_at at time zone 'Asia/Kuala_Lumpur')::date = d.day) as accounts,
      (select count(*)::int from public.ai_calls a where (a.at at time zone 'Asia/Kuala_Lumpur')::date = d.day) as questions,
      (select count(*)::int from public.cases c where (c.created_at at time zone 'Asia/Kuala_Lumpur')::date = d.day) as requests
    from d order by d.day`

  const [ask] = await db<{ calls: number; ai: number; offline: number; errors: number; unhelpful: number }[]>`
    select count(*)::int as calls,
      count(*) filter (where mode = 'ai')::int as ai,
      count(*) filter (where mode = 'lite')::int as offline,
      count(*) filter (where outcome = 'error')::int as errors,
      (select count(*)::int from public.assistant_feedback where created_at > now() - interval '14 days' and not helpful) as unhelpful
    from public.ai_calls where at > now() - interval '14 days'`
  const byIntent = await db<{ intent: string; n: number }[]>`
    select coalesce(intent, 'other') as intent, count(*)::int as n from public.ai_calls
    where at > now() - interval '14 days' group by 1 order by 2 desc limit 8`

  // Each run records its steps separately; keep_alive runs on every tick, so it marks the run.
  // The run is healthy when no step that started within two minutes of it failed.
  const [cron] = await db<{ started_at: Date; ok: boolean }[]>`
    select r.started_at, not exists (select 1 from public.job_runs f where not f.ok
      and f.started_at between r.started_at - interval '1 minute' and r.started_at + interval '2 minutes') as ok
    from (select started_at from public.job_runs where step = 'keep_alive' order by started_at desc limit 1) r`

  const n = (key: string) => Number(k?.[key] ?? 0)
  const cap = Number(env().ASSISTANT_DAILY_CAP) || 45
  const aiConfigured = Boolean(env().OPENROUTER_API_KEY) && env().AI_PROVIDER !== 'off'
  const cronAge = cron ? (nowMs - new Date(cron.started_at).getTime()) / 3_600_000 : null
  const fbN = n('fb_n')

  const attention: Insights['attention'] = []
  if (n('sec_high') > 0) attention.push({ level: 'urgent', title: `${n('sec_high')} security alert${n('sec_high') === 1 ? '' : 's'} to review`, detail: 'Attacks, wrong authenticator codes or role changes.', href: '/staff/security' })
  else if (n('sec_medium') > 0) attention.push({ level: 'warn', title: `${n('sec_medium')} security event${n('sec_medium') === 1 ? '' : 's'} to review`, detail: 'Locked accounts, scanner probes or prompt injection.', href: '/staff/security' })
  if (n('overdue') > 0) attention.push({ level: 'urgent', title: `${n('overdue')} request${n('overdue') === 1 ? '' : 's'} waiting over 24 hours`, detail: 'No reply to the student yet.', href: '/staff' })
  if (!cron || (cronAge ?? 99) > 3) attention.push({ level: 'urgent', title: 'Scheduled jobs are not running', detail: cron ? `Last run ${Math.round(cronAge!)} hours ago.` : 'No run recorded yet.', href: null })
  else if (!cron.ok) attention.push({ level: 'warn', title: 'The last scheduled run had a failing step', detail: 'Check Vercel runtime logs for "cron tick".', href: null })
  if (n('open_problems') > 0) attention.push({ level: 'warn', title: `${n('open_problems')} feedback report${n('open_problems') === 1 ? '' : 's'} to read`, detail: 'Students told you something.', href: '/staff/feedback' })
  if (ask && ask.errors > 0) attention.push({ level: 'warn', title: `Ask NHR fell back offline ${ask.errors} time${ask.errors === 1 ? '' : 's'} in 14 days`, detail: 'The AI provider failed; students still got verified offline answers.', href: null })
  if (aiConfigured && n('ai_today') >= cap) attention.push({ level: 'warn', title: 'Today\'s AI allowance is used up', detail: `${cap} calls. Answers are offline until midnight KL time.`, href: null })
  if (!pushKeys()) attention.push({ level: 'info', title: 'Reminders are off', detail: 'Add the VAPID keys in Vercel to turn on notifications.', href: null })
  if (n('open_errors') > 0) attention.push({ level: 'info', title: `${n('open_errors')} open error group${n('open_errors') === 1 ? '' : 's'}`, detail: 'Grouped server errors waiting for a look.', href: null })

  return {
    generatedAt: new Date(nowMs).toISOString(),
    kpis: {
      accounts: n('accounts'), newAccounts7d: n('new7d'), active7d: n('active7d'),
      openRequests: n('open_requests'), overdueRequests: n('overdue'),
      medianFirstReplyHours: k?.median_reply_h == null ? null : Math.round(Number(k.median_reply_h) * 10) / 10,
      questions7d: n('q7'),
      aiShare: n('q7') >= MIN_COHORT ? Math.round((n('q7_ai') / n('q7')) * 100) : null,
      helpfulRate: fbN >= MIN_COHORT ? Math.round((n('fb_yes') / fbN) * 100) : null,
      feedbackCount: fbN,
      pushDevices: n('push_devices'),
    },
    days,
    ask: { calls14d: ask?.calls ?? 0, ai: ask?.ai ?? 0, offline: ask?.offline ?? 0, providerErrors: ask?.errors ?? 0, byIntent, unhelpful14d: ask?.unhelpful ?? 0 },
    attention,
    health: {
      db: { ok: true, latencyMs: dbMs },
      cron: cron ? { at: new Date(cron.started_at).toISOString(), ok: cron.ok, ageHours: Math.round((cronAge ?? 0) * 10) / 10 } : null,
      mail: mailChannel(),
      ai: { configured: aiConfigured, usedToday: n('ai_today'), cap },
      push: { configured: Boolean(pushKeys()), devices: n('push_devices'), sent7d: n('push_sent7d') },
      openErrors: n('open_errors'),
      openProblems: n('open_problems'),
      release: (env().RELEASE_SHA ?? 'dev').slice(0, 7),
    },
  }
}
