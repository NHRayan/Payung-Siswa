// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi } from 'vitest'
import { buildExport, deleteAccount } from '../me'
import { createHash } from 'node:crypto'

function makeDb(programming: Array<(text: string) => unknown[] | void> = []) {
  const statements: string[] = []
  const db = Object.assign(
    async function db(strings: TemplateStringsArray) {
      const text = strings.join('$?')
      statements.push(text)
      for (const p of programming) {
        const out = p(text)
        if (out !== undefined) return out
      }
      return []
    },
    { statements, json: (v: unknown) => v },
  )
  return db
}
type DbStub = ReturnType<typeof makeDb>

const USER = '00000000-0000-0000-0000-00000000000a'
const asSql = (db: DbStub) => db as unknown as import('../sql').Sql

describe('buildExport', () => {
  it('collects every table about the user and camelCases key fields', async () => {
    const db = makeDb([
      (t) => (t.includes('from public.profiles') ? [{ id: USER, email: 'a@example.test', locale: 'en', created_at: new Date('2026-12-01T00:00:00Z') }] : undefined),
      (t) => (t.includes('from public.consents') ? [{ user_id: USER, scope: 'telemetry', granted: true }] : undefined),
      (t) => (t.includes('from public.obligations') ? [{ id: 'o1', user_id: USER, type: 'student_pass' }] : undefined),
      (t) => (t.includes('from public.journeys') ? [{ id: 'j1', user_id: USER }] : undefined),
      (t) => (t.includes('from public.reminders') ? [] : undefined),
      (t) => (t.includes('from public.kit_progress') ? [] : undefined),
      (t) => (t.includes('from public.problem_reports') ? [] : undefined),
      (t) => (t.includes('from public.email_outbox') ? [] : undefined),
    ])
    const bundle = await buildExport(asSql(db), USER)
    expect(bundle.profile).toMatchObject({ id: USER, email: 'a@example.test' })
    expect(bundle.consents[0]).toMatchObject({ userId: USER, scope: 'telemetry' })
    expect(bundle.obligations[0]).toMatchObject({ userId: USER })
    expect(Object.keys(bundle)).toEqual(['exportedAt', 'profile', 'consents', 'obligations', 'journeys', 'reminders', 'kitProgress', 'problemReports', 'outbox', 'nhrMemory'])
  })

  it('dates become ISO strings', async () => {
    const db = makeDb([
      (t) => (t.includes('from public.profiles') ? [{ created_at: new Date('2026-12-01T00:00:00Z') }] : undefined),
    ])
    const bundle = await buildExport(asSql(db), USER)
    expect((bundle.profile as Record<string, unknown>).createdAt).toBe('2026-12-01T00:00:00.000Z')
  })
})

describe('deleteAccount', () => {
  it('deletes rows, the auth user, then writes a hashed audit row', async () => {
    const db = makeDb()
    const deleteUser = vi.fn().mockResolvedValue(undefined)
    const audit = vi.fn().mockResolvedValue(undefined)
    const out = await deleteAccount(asSql(db), USER, deleteUser, 'salt', audit)
    expect(out).toEqual({ rowsDeleted: true, authDeleted: true })
    expect(db.statements.some((t) => t.includes('delete_user_data'))).toBe(true)
    expect(deleteUser).toHaveBeenCalledWith(USER)
    expect(audit).toHaveBeenCalledTimes(1)
    const [action, target] = audit.mock.calls[0]!
    expect(action).toBe('user.delete')
    // The audit target is the first 16 hex chars of sha256(userId + salt), never the raw id.
    expect(target).toBe(createHash('sha256').update(USER + 'salt').digest('hex').slice(0, 16))
    expect(target).not.toContain(USER)
  })

  it('treats an already-deleted auth user as success', async () => {
    const db = makeDb()
    const deleteUser = vi.fn().mockRejectedValue(new Error('User not found'))
    const audit = vi.fn().mockResolvedValue(undefined)
    const out = await deleteAccount(asSql(db), USER, deleteUser, 'salt', audit)
    expect(out.authDeleted).toBe(true)
  })

  it('propagates real auth failures', async () => {
    const db = makeDb()
    const deleteUser = vi.fn().mockRejectedValue(new Error('500 unexpected'))
    await expect(deleteAccount(asSql(db), USER, deleteUser, 'salt', vi.fn())).rejects.toThrow('500 unexpected')
  })
})
