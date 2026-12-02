// Author: Nahid Hasan Rayan (NHR)
// The job runner. Authenticated with a timing-safe compare of sha256 digests so
// secret length never leaks through the comparison. Stops at 40 s and resumes next tick.
import { timingSafeEqual, createHash } from 'node:crypto'
import { CORE_STEPS, runAllSteps, stepContext, type JobStep, type StepOutcome } from '@/lib/server/jobs'
import { checkKitLinks } from '@/lib/server/link-health'
import { generateReminders, queueDueReminders } from '@/lib/server/reminders'
import { sendOutbox } from '@/lib/server/email'
import { getRuleSet } from '@/lib/server/repo'
import { getSettings } from '@/lib/server/settings'
import { env } from '@/lib/server/env'
import { sql } from '@/lib/server/sql'
import { klWeekStartMs } from '@/lib/server/time'
import { log } from '@/lib/server/log'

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
      if (queued > 0) await sendOutbox(ctx.db, budget)
    },
  },
  {
    name: 'outbox_send',
    cadence: 'tick',
    run: async (ctx) => {
      const budget = (await getSettings()).email_daily_budget
      const results = await sendOutbox(ctx.db, budget)
      const failed = results.filter((r) => !r.ok).length
      if (failed > 0) throw new Error(`outbox: ${failed} failed send(s)`)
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
