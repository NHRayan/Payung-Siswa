// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { claimItem, claimAll, ItemSkipped } from '../claim'
import { SyncClaimRequestSchema } from '@payung/contract'

// A postgres.js-shaped stub that records statements and can be programmed per call.
function makeDb(programming: Array<(text: string, values: unknown[]) => unknown[] | void> = []) {
  const statements: Array<{ text: string; values: unknown[] }> = []
  const db = Object.assign(
    async function db(strings: TemplateStringsArray, ...values: unknown[]) {
      const text = strings.join('$?')
      statements.push({ text, values })
      for (const p of programming) {
        const out = p(text, values)
        if (out !== undefined) return out
      }
      return []
    },
    {
      statements,
      json: (v: unknown) => v,
    },
  )
  return db
}
type DbStub = ReturnType<typeof makeDb>

const USER = '00000000-0000-0000-0000-00000000000a'
const ITEM = SyncClaimRequestSchema.parse({
  schemaVersion: 1,
  items: [
    { type: 'student_pass', expiry: '2027-03-15', label: null, updatedAt: '2026-12-01T08:00:00.000Z' },
  ],
}).items[0]!

const asSql = (db: DbStub) => db as unknown as import('../sql').Sql

describe('claimItem', () => {
  it('creates when no row matches and upserts the journey when present', async () => {
    const db = makeDb([
      (text) => (text.includes('savepoint') || text.includes('release') ? [] : undefined),
      (text) => (text.includes('select id, type, expiry, label, updated_at') ? [] : undefined),
      (text) => (text.includes('insert into public.obligations') ? [{ id: 'ob-1' }] : undefined),
    ])
    const item = { ...ITEM, journey: { emgsPercent: 40, steps: nineTodo() } }
    const change = await claimItem(asSql(db), USER, item, 0)
    expect(change).toEqual({ index: 0, action: 'created', obligationId: 'ob-1' })
    expect(db.statements.some((s) => s.text.includes('insert into public.journeys'))).toBe(true)
  })

  it('is unchanged when the row is at least as new', async () => {
    const db = makeDb([
      (text) => (text.includes('select id, type, expiry, label, updated_at')
        ? [{ id: 'ob-9', type: 'student_pass', expiry: '2027-03-15', label: null, updated_at: new Date('2026-12-02T00:00:00Z') }]
        : undefined),
    ])
    const change = await claimItem(asSql(db), USER, ITEM, 3)
    expect(change).toEqual({ index: 3, action: 'unchanged', obligationId: 'ob-9' })
    expect(db.statements.some((s) => s.text.includes('update public.obligations'))).toBe(false)
  })

  it('updates the row when the incoming item is newer', async () => {
    const db = makeDb([
      (text) => (text.includes('select id, type, expiry, label, updated_at')
        ? [{ id: 'ob-9', type: 'student_pass', expiry: '2027-03-15', label: null, updated_at: new Date('2026-11-01T00:00:00Z') }]
        : undefined),
    ])
    const change = await claimItem(asSql(db), USER, ITEM, 0)
    expect(change.action).toBe('updated')
    expect(db.statements.some((s) => s.text.includes('update public.obligations'))).toBe(true)
  })

  it('skips with LIMIT_REACHED when the insert hits the cap trigger', async () => {
    const db = makeDb([
      (text) => (text.includes('insert into public.obligations') ? Promise.reject(new Error('obligation limit reached (20)')) as never : undefined),
    ])
    const change = await claimItem(asSql(db), USER, ITEM, 1)
    expect(change).toEqual({ index: 1, action: 'skipped', obligationId: null, reason: 'LIMIT_REACHED' })
    expect(db.statements.some((s) => s.text.includes('rollback to savepoint'))).toBe(true)
  })

  it('maps constraint failures to a skipped item instead of failing the batch', async () => {
    const db = makeDb([
      (text) => (text.includes('insert into public.journeys') ? Promise.reject(new Error('new row violates check constraint')) as never : undefined),
      (text) => (text.includes('insert into public.obligations') ? [{ id: 'ob-2' }] : undefined),
    ])
    const item = { ...ITEM, journey: { emgsPercent: null, steps: nineTodo() } }
    const change = await claimItem(asSql(db), USER, item, 0)
    expect(change.action).toBe('skipped')
    expect(change.reason).toBe('INVALID')
  })
})

describe('claimAll', () => {
  it('reports every index even when items fail', async () => {
    const db = makeDb([
      (text) => (text.includes('insert into public.obligations') ? Promise.reject(new Error('obligation limit reached (20)')) as never : undefined),
    ])
    const req = SyncClaimRequestSchema.parse({
      schemaVersion: 1,
      items: [
        { type: 'passport', expiry: '2028-01-01', label: null, updatedAt: '2026-12-01T08:00:00.000Z' },
        { type: 'insurance', expiry: '2027-06-01', label: 'axa', updatedAt: '2026-12-01T08:00:00.000Z' },
      ],
    })
    const out = await claimAll(asSql(db), USER, req)
    expect(out.changes.map((c) => [c.index, c.action])).toEqual([[0, 'skipped'], [1, 'skipped']])
  })
})

describe('ItemSkipped', () => {
  it('carries the reason', () => {
    expect(new ItemSkipped('LIMIT_REACHED').reason).toBe('LIMIT_REACHED')
  })
})

function nineTodo() {
  const keys = [
    'gather_documents',
    'pay_fees',
    'submit_application',
    'emgs_processing',
    'passport_hand_in',
    'passport_returned',
    'immigration_stamp',
    'collect_pass',
    'update_records',
  ] as const
  return keys.map((key) => ({ key, status: 'todo' as const }))
}
