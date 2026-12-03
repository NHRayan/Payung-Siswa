// Author: Nahid Hasan Rayan (NHR)
// Cron step registry and runner. Each step is isolated, timed and recorded in job_runs.
// A step declares its cadence: 'tick' runs on every invocation, daily and weekly steps
// skip themselves when an ok run already exists for the current KL day or week.
import { sql, type Sql } from './sql'
import { klToday, klWeekStartMs } from './time'
import { log } from './log'

export type StepCadence = 'tick' | 'daily' | 'weekly'

export interface StepContext {
  db: Sql
  /** Epoch ms at the start of the tick. Steps that need wall-clock time read this, never Date.now(). */
  nowMs: number
  klDay: string
  klWeekStartMs: number
}

export interface JobStep {
  name: string
  cadence: StepCadence
  run: (ctx: StepContext) => Promise<void>
}

export interface StepOutcome {
  step: string
  ok: boolean
  skipped: boolean
  ms: number
  detail: unknown
}

const DETAIL_MAX = 2000

function briefDetail(detail: unknown): unknown {
  try {
    const s = JSON.stringify(detail ?? {})
    return JSON.parse(s.length > DETAIL_MAX ? s.slice(0, DETAIL_MAX) : s)
  } catch {
    return { note: 'unserialisable detail' }
  }
}

async function okRunExists(db: Sql, step: string, klDay: string, weekStartMs: number, cadence: StepCadence): Promise<boolean> {
  const rows = cadence === 'weekly'
    ? await db<{ n: number }[]>`select count(*)::int as n from public.job_runs
        where step = ${step} and ok and started_at >= ${new Date(weekStartMs)}`
    : await db<{ n: number }[]>`select count(*)::int as n from public.job_runs
        where step = ${step} and ok and kl_day = ${klDay}`
  return (rows[0]?.n ?? 0) > 0
}

async function record(db: Sql, step: string, klDay: string, startedAt: Date, ok: boolean, detail: unknown): Promise<void> {
  await db`insert into public.job_runs (step, kl_day, started_at, ok, detail, finished_at)
    values (${step}, ${klDay}, ${startedAt}, ${ok}, ${db.json(briefDetail(detail) as never)}, now())`
}

/** Runs one step, never throws, and writes the job_runs row. Elapsed time uses the monotonic clock. */
export async function runStep(step: JobStep, ctx: StepContext): Promise<StepOutcome> {
  const startedAt = new Date()
  const started = performance.now()
  try {
    if (step.cadence !== 'tick' && (await okRunExists(ctx.db, step.name, ctx.klDay, ctx.klWeekStartMs, step.cadence))) {
      return { step: step.name, ok: true, skipped: true, ms: 0, detail: { reason: 'already ok this period' } }
    }
    await step.run(ctx)
    const ms = Math.round(performance.now() - started)
    // The work succeeded. A recording outage must not mark the step as failed, only as unrecorded.
    let recorded = true
    try {
      await record(ctx.db, step.name, ctx.klDay, startedAt, true, { duration_ms: ms })
    } catch {
      recorded = false
    }
    return { step: step.name, ok: true, skipped: false, ms, detail: recorded ? {} : { note: 'job_runs insert failed' } }
  } catch (e) {
    const ms = Math.round(performance.now() - started)
    const message = e instanceof Error ? e.message : String(e)
    // A failed run is recorded as not ok so the next tick retries the step.
    try {
      await record(ctx.db, step.name, ctx.klDay, startedAt, false, { error: message, duration_ms: ms })
    } catch (recordErr) {
      log.error('job record failed', { route: 'cron.tick', stack: recordErr instanceof Error ? recordErr.stack : undefined })
    }
    return { step: step.name, ok: false, skipped: false, ms, detail: { error: message } }
  }
}

/** Budgeted run of every step, in order. The tick stops early when the budget is spent. */
export async function runAllSteps(steps: readonly JobStep[], ctx: StepContext, budgetMs: number): Promise<StepOutcome[]> {
  const deadline = performance.now() + budgetMs
  const outcomes: StepOutcome[] = []
  for (const step of steps) {
    if (performance.now() >= deadline) {
      outcomes.push({ step: step.name, ok: true, skipped: true, ms: 0, detail: { reason: 'budget spent, resume next tick' } })
      continue
    }
    outcomes.push(await runStep(step, ctx))
  }
  return outcomes
}

export function stepContext(db: Sql, nowMs: number): StepContext {
  return { db, nowMs, klDay: klToday(nowMs), klWeekStartMs: klWeekStartMs(nowMs) }
}

// ---------------------------------------------------------------------------
// The steps themselves. The registry owns orchestration; a step only does work.

const rollups = async (ctx: StepContext): Promise<void> => {
  await ctx.db`
    insert into public.daily_stats (day, signups, visitors, check_runs, kit_opens, assistant, api_p50_ms, api_p95_ms)
    values (${ctx.klDay},
      (select count(*)::int from public.events where day = ${ctx.klDay} and name = 'signup_complete'),
      (select count(distinct anon_id)::int from public.events where day = ${ctx.klDay}),
      (select count(*)::int from public.events where day = ${ctx.klDay} and name = 'check_run'),
      (select count(*)::int from public.events where day = ${ctx.klDay} and name = 'kit_open'),
      (select count(*)::int from public.events where day = ${ctx.klDay} and name = 'assistant_ask'),
      (select percentile_disc(0.5) within group (order by ms) from public.api_metrics where at > now() - interval '1 hour'),
      (select percentile_disc(0.95) within group (order by ms) from public.api_metrics where at > now() - interval '1 hour'))
    on conflict (day) do update set
      signups = excluded.signups, visitors = excluded.visitors, check_runs = excluded.check_runs,
      kit_opens = excluded.kit_opens, assistant = excluded.assistant, api_p50_ms = excluded.api_p50_ms,
      api_p95_ms = excluded.api_p95_ms, updated_at = now()
  `
}

const ruleFreshness = async (ctx: StepContext): Promise<void> => {
  await ctx.db`
    insert into public.error_groups (fingerprint, source, route, message, top_frame, count)
    values ('rule_freshness_stale', 'cron', 'cron.tick', 'No ruleset published in the last 30 days', null, 1)
    on conflict (fingerprint) do update set count = public.error_groups.count + 1, last_seen = now(),
      regressed = public.error_groups.regressed or public.error_groups.status = 'resolved',
      status = case when public.error_groups.status = 'resolved' then 'open' else public.error_groups.status end,
      resolved_at = case when public.error_groups.status = 'resolved' then null else public.error_groups.resolved_at end
    where not exists (
      select 1 from public.rule_sets
      where published_at > now() - interval '30 days')
  `
}

const healthSnapshot = async (ctx: StepContext): Promise<void> => {
  const startedAt = performance.now()

  // Measure a real database round-trip.
  await ctx.db`select 1`

  const dbMs = Math.max(1, Math.ceil(performance.now() - startedAt))

  await ctx.db`
    insert into public.health_snapshots (db_ms, db_bytes, detail)
    values (
      ${dbMs},
      pg_database_size(current_database()),
      ${ctx.db.json({ kl_day: ctx.klDay } as never)}
    )
  `
}

export const CORE_STEPS: readonly JobStep[] = [
  {
    name: 'keep_alive',
    cadence: 'tick',
    run: async (ctx) => {
      await ctx.db`select 1`
    },
  },
  {
    name: 'rollups',
    cadence: 'tick',
    run: rollups,
  },
  {
    name: 'retention',
    cadence: 'daily',
    run: async (ctx) => {
      await ctx.db`select private.retention_sweep()`
    },
  },
  {
    name: 'rule_freshness',
    cadence: 'daily',
    run: ruleFreshness,
  },
  {
    name: 'health_snapshot',
    cadence: 'daily',
    run: healthSnapshot,
  },
]
