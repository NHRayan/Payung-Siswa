// Author: Nahid Hasan Rayan (NHR)
// The job runner. Authenticated with a timing-safe compare of sha256 digests so
// secret length never leaks through the comparison. Stops at 40 s and resumes next tick.
import { timingSafeEqual, createHash } from 'node:crypto'
import { CORE_STEPS, runAllSteps, stepContext, type JobStep, type StepOutcome } from '@/lib/server/jobs'
import { checkKitLinks } from '@/lib/server/link-health'
import { generateReminders, queueDueReminders } from '@/lib/server/reminders'
import { sendOutbox } from '@/lib/server/email'
import { mailChannel } from '@/lib/server/mailer'
import { sendDuePush, webPushSender } from '@/lib/server/push'
import { collectDigest, decideDigest } from '@/lib/server/digest'
import { getRuleSet } from '@/lib/server/repo'
import { getSettings } from '@/lib/server/settings'
import { env } from '@/lib/server/env'
import { sql } from '@/lib/server/sql'
import { klWeekStartMs } from '@/lib/server/time'
import { log } from '@/lib/server/log'
import { pushPending, sweepSecurity } from '@/lib/server/security'

export const maxDuration = 60

const BUDGET_MS = 40_000

function bearerOk(provided: string | null, secret: string): boolean {
  if (!provided || !/^Bearer\s+\S+$/i.test(provided)) return false
  const token = provided.replace(/^Bearer\s+/i, '')
  const a = createHash('sha256').update(token).digest()
  const b = createHash('sha256').update(secret).digest()
  return token.length === secret.length && timingSafeEqual(a, b)
}

const ALL_STEPS: readonly JobStep[] = [
  ...CORE_STEPS,
  // Role changes and admin actions recorded by the database reach admins' phones here.
  { name: 'security_alerts', cadence: 'tick', run: async (ctx) => { await pushPending(ctx.db) } },
  // Security logs (including addresses) are kept 60 days; expired blocks are dropped.
  { name: 'security_sweep', cadence: 'daily', run: async (ctx) => { await sweepSecurity(ctx.db) } },
  {
    name: 'reminders_generate',
    cadence: 'daily',
    run: async (ctx) => {
      const ruleSet = await getRuleSet()
      if (!ruleSet) return
      await generateReminders(ctx.db, ruleSet, ctx.klDay)
    },
  },
  {
    name: 'reminders_send',
    cadence: 'tick',
    run: async (ctx) => {
      const budget = (await getSettings()).email_daily_budget
      const queued = await queueDueReminders(ctx.db, ctx.klDay)
      if (queued > 0 && mailChannel() !== 'none') await sendOutbox(ctx.db, budget)
    },
  },
  {
    name: 'outbox_send',
    cadence: 'tick',
    run: async (ctx) => {
      // With no mail channel set, email waits in the outbox instead of failing every hour.
      if (mailChannel() === 'none') return
      const budget = (await getSettings()).email_daily_budget
      const results = await sendOutbox(ctx.db, budget)
      const failed = results.filter((r) => !r.ok).length
      if (failed > 0) throw new Error(`outbox: ${failed} failed send(s)`)
    },
  },
  {
    name: 'push_send',
    cadence: 'tick',
    run: async (ctx) => {
      const send = webPushSender()
      if (!send) return // VAPID keys not set: push is off, not failing
      const r = await sendDuePush(ctx.db, ctx.nowMs, send)
      if (r.failed > 0 && r.sent === 0) throw new Error(`push: ${r.failed} failed send(s)`)
    },
  },
  {
    name: 'owner_digest',
    cadence: 'daily',
    run: async (ctx) => {
      const owner = env().OWNER_EMAIL
      if (!owner) return // no owner configured: the digest is off, not failing
      const [sent] = await ctx.db<{ n: number }[]>`
        select count(*)::int as n from public.email_outbox
        where template = 'owner_digest' and sent_at::date = current_date`
      const q = await collectDigest(ctx.db, ctx.nowMs)
      const decision = decideDigest(q, (sent?.n ?? 0) > 0)
      if (!decision.shouldSend) return
      // The digest is priority 2 (support-level), never blocking reminder sends.
      // Alert lines ride in payload; the sender substitutes them into {body}.
      await ctx.db`insert into public.email_outbox (to_email, template, locale, priority, payload)
        values (${owner}, 'owner_digest', 'en', 2, ${ctx.db.json({ body: decision.body } as never)})`
    },
  },
  {
    name: 'link_health',
    cadence: 'weekly',
    run: async (ctx) => {
      await checkKitLinks(ctx.db)
    },
  },
]

async function tick(): Promise<Response> {
  const nowMs = Date.now()
  const db = sql()
  const ctx = { ...stepContext(db, nowMs), klWeekStartMs: klWeekStartMs(nowMs) }
  const outcomes = await runAllSteps(ALL_STEPS, ctx, BUDGET_MS)
  const failed = outcomes.filter((o) => !o.ok)
  if (failed.length) log.error('cron tick had failing steps', { route: 'cron.tick', detail: failed.map((f) => f.step) })
  const body = {
    ok: failed.length === 0,
    klDay: ctx.klDay,
    steps: outcomes.map((o: StepOutcome) => ({ step: o.step, ok: o.ok, skipped: o.skipped, ms: o.ms })),
  }
  return Response.json(body, { status: 200, headers: { 'cache-control': 'no-store' } })
}

export async function POST(req: Request): Promise<Response> {
  if (!bearerOk(req.headers.get('authorization'), env().CRON_SECRET)) {
    return Response.json({ error: { code: 'UNAUTHENTICATED', message: 'Not allowed.', requestId: 'cron' } }, { status: 401, headers: { 'cache-control': 'no-store' } })
  }
  return tick()
}

// Vercel cron sends GET with its own CRON_SECRET header arrangement; GitHub Actions uses POST.
export async function GET(req: Request): Promise<Response> {
  const auth = req.headers.get('authorization')
  const vercelCron = req.headers.get('x-vercel-cron') === '1' && req.headers.get('x-vercel-cron-auth') === env().CRON_SECRET
  if (!vercelCron && !bearerOk(auth, env().CRON_SECRET)) {
    return Response.json({ error: { code: 'UNAUTHENTICATED', message: 'Not allowed.', requestId: 'cron' } }, { status: 401, headers: { 'cache-control': 'no-store' } })
  }
  return tick()
}
