// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { CORE_STEPS, runStep, runAllSteps, stepContext, type JobStep, type StepContext, type StepOutcome } from '../jobs'

// job_runs access goes through a recording stub that mimics a postgres.js tagged template.
function makeDb() {
  const calls: Array<{ text: string; values: unknown[] }> = []
  const queryResults = new Map<string, unknown[]>()
  const db = Object.assign(
    async function db(strings: TemplateStringsArray, ...values: unknown[]) {
      const text = strings.join('$?')
      calls.push({ text, values })
      if (text.includes('count(*)')) {
        for (const [needle, rows] of queryResults) if (text.includes(needle)) return rows
        return [{ n: 0 }]
      }
      return []
    },
    {
      calls,
      queryResults,
      json: (v: unknown) => v,
    },
  )
  return db
}
type DbStub = ReturnType<typeof makeDb>

const asSql = (db: DbStub) => db as unknown as import('../sql').Sql

function ctxFor(db: DbStub): StepContext {
  return { ...stepContext(asSql(db), Date.UTC(2026, 11, 2, 4, 0, 0)), klWeekStartMs: Date.UTC(2026, 10, 29, 19, 0, 0) }
}

describe('runStep', () => {
  let db: DbStub
  beforeEach(() => { db = makeDb() })

  it('records an ok run', async () => {
    const step: JobStep = { name: 'x', cadence: 'tick', run: vi.fn().mockResolvedValue(undefined) }
    const out = await runStep(step, ctxFor(db))
    expect(out.ok).toBe(true)
    expect(out.skipped).toBe(false)
    const insert = db.calls.find((c) => c.text.startsWith('insert into public.job_runs') && c.values.includes(true))
    expect(insert).toBeDefined()
    expect(insert!.text).toContain('started_at')
    expect(insert!.values[2]).toBeInstanceOf(Date)
    expect(insert!.values[4]).toEqual(expect.objectContaining({ duration_ms: expect.any(Number) }))
  })

  it('isolates a failing step and records the error', async () => {
    const step: JobStep = { name: 'boom', cadence: 'tick', run: vi.fn().mockRejectedValue(new Error('db down')) }
    const out = await runStep(step, ctxFor(db))
    expect(out.ok).toBe(false)
    expect(out.detail).toEqual({ error: 'db down' })
    const insert = db.calls.find((c) => c.text.startsWith('insert into public.job_runs') && c.values.includes(false))
    expect(insert).toBeDefined()
    expect(insert!.text).toContain('started_at')
    expect(insert!.values[2]).toBeInstanceOf(Date)
    expect(insert!.values[4]).toEqual(expect.objectContaining({
      error: 'db down',
      duration_ms: expect.any(Number),
    }))
  })

  it('skips a daily step that already succeeded today', async () => {
    db.queryResults.set('job_runs', [{ n: 1 }])
    const step: JobStep = { name: 'd', cadence: 'daily', run: vi.fn() }
    const out = await runStep(step, ctxFor(db))
    expect(out.skipped).toBe(true)
    expect(step.run).not.toHaveBeenCalled()
  })

  it('retries a daily step when today only has failures', async () => {
    db.queryResults.set('job_runs', [{ n: 0 }])
    const step: JobStep = { name: 'd', cadence: 'daily', run: vi.fn().mockResolvedValue(undefined) }
    const out = await runStep(step, ctxFor(db))
    expect(out.skipped).toBe(false)
    expect(step.run).toHaveBeenCalled()
  })

  it('keeps running when the job_runs insert itself fails', async () => {
    const broken = Object.assign(
      async () => { throw new Error('insert failed') },
      { calls: [] as Array<{ text: string; values: unknown[] }>, queryResults: new Map<string, unknown[]>(), json: (v: unknown) => v },
    )
    const step: JobStep = { name: 's', cadence: 'tick', run: vi.fn().mockResolvedValue(undefined) }
    const out = await runStep(step, ctxFor(broken as unknown as DbStub))
    expect(out.ok).toBe(true)
  })
})

describe('CORE_STEPS', () => {
  it('records a positive database round-trip measurement in health snapshots', async () => {
    const db = makeDb()
    const step = CORE_STEPS.find((candidate) => candidate.name === 'health_snapshot')

    expect(step).toBeDefined()

    await step!.run(ctxFor(db))

    expect(db.calls.some((call) => call.text.includes('select 1'))).toBe(true)

    const insert = db.calls.find((call) =>
      call.text.includes('insert into public.health_snapshots')
    )

    expect(insert).toBeDefined()
    expect(insert!.values[0]).toEqual(expect.any(Number))
    expect(insert!.values[0]).toBeGreaterThan(0)
  })
})

describe('runAllSteps budget', () => {
  it('stops issuing steps once the budget is spent', async () => {
    const db = makeDb()
    const slow: JobStep = { name: 'slow', cadence: 'tick', run: () => new Promise<void>((r) => setTimeout(r, 120)) }
    const never: JobStep = { name: 'never', cadence: 'tick', run: vi.fn() }
    const outcomes: StepOutcome[] = await runAllSteps([slow, never], ctxFor(db), 50)
    expect(outcomes).toHaveLength(2)
    expect(outcomes[1]!.skipped).toBe(true)
    expect(never.run).not.toHaveBeenCalled()
  })
})
