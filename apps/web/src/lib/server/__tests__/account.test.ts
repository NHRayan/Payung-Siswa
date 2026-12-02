// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi } from 'vitest'
import { getAccount, updateProfile, upsertConsents } from '../account'
import { ApiError } from '../errors'

const USER = '00000000-0000-0000-0000-00000000000a'

function makeDb(handlers: Array<(text: string) => unknown[] | void> = []) {
  const statements: string[] = []
  // Called two ways: as a tagged template (strings.join gives the SQL text) and
  // as postgres.js's bulk helper db(rows, ...cols) (the rows array reaches us as
  // the first argument; its join text is noise we simply record and ignore).
  const db = Object.assign(
    async function db(strings: TemplateStringsArray | unknown[]) {
      const text = (strings as unknown[]).join('$?').trim()
      statements.push(text)
      for (const h of handlers) {
        const out = h(text)
        if (out !== undefined) return out
      }
      return []
    },
    { statements, json: (v: unknown) => v },
  )
  return db
}
type DbStub = ReturnType<typeof makeDb>
const asSql = (db: DbStub) => db as unknown as import('../sql').Sql

const profileRow = (over: Partial<Record<string, unknown>> = {}) => ({
  id: USER, email: 'a@example.test', locale: 'en', campus: null, faculty: null, programme_level: null,
  intake: null, share_with_office: false, reminder_prefs: null, privacy_version: '2026-12-01',
  disabled: false, created_at: new Date('2026-12-01T00:00:00Z'), updated_at: new Date('2026-12-01T00:00:00Z'),
  ...over,
})

describe('getAccount', () => {
  it('maps snake_case rows to the contract profile and lists granted scopes', async () => {
    const db = makeDb([
      (t) => (t.includes('select scope from public.consents') ? [{ scope: 'telemetry' }] : undefined),
      (t) => (t.includes('public.profiles') && t.includes('from public.profiles') ? [profileRow({ campus: 'kl' })] : undefined),
    ])
    const out = await getAccount(asSql(db), USER)
    expect(out.profile.campus).toBe('kl')
    expect(out.profile.createdAt).toBe('2026-12-01T00:00:00.000Z')
    expect(out.consents.scopes).toEqual(['telemetry'])
  })
  it('404s when the profile row is missing', async () => {
    const db = makeDb()
    await expect(getAccount(asSql(db), USER)).rejects.toThrow(ApiError)
  })
})

describe('updateProfile', () => {
  it('merges the update over the current row and writes all whitelisted columns', async () => {
    // The update stub returns the merged row, like RETURNING would.
    const merged = profileRow({ locale: 'ms', faculty: 'Engineering', share_with_office: true })
    const db = makeDb([
      (t) => (t.startsWith('update public.profiles') ? [merged] : undefined),
      (t) => (t.includes('from public.profiles') ? [profileRow()] : undefined),
    ])
    const out = await updateProfile(asSql(db), USER, { shareWithOffice: true, faculty: 'Engineering' })
    expect(out.shareWithOffice).toBe(true)
    expect(out.faculty).toBe('Engineering')
    const updateStmt = db.statements.find((t) => t.startsWith('update public.profiles'))!
    for (const col of ['locale', 'campus', 'faculty', 'programme_level', 'intake', 'share_with_office', 'reminder_prefs']) {
      expect(updateStmt).toContain(col)
    }
    // last_seen_at, privacy_version and email are never written by PUT /me.
    expect(updateStmt).not.toContain('last_seen_at')
    expect(updateStmt).not.toContain('privacy_version =')
  })
  it('refuses a disabled profile explicitly', async () => {
    const db = makeDb([(t) => (t.includes('public.profiles') ? [profileRow({ disabled: true })] : undefined)])
    await expect(updateProfile(asSql(db), USER, { locale: 'ms' })).rejects.toThrow('disabled')
  })
  it('unchanged fields keep their current values (no partial-overwrite bugs)', async () => {
    const db = makeDb([(t) => (t.includes('public.profiles') ? [profileRow({ faculty: 'Engineering', intake: '2026-10', reminder_prefs: { email: true } })] : undefined)])
    const out = await updateProfile(asSql(db), USER, { locale: 'ar' })
    expect(out.faculty).toBe('Engineering')
    expect(out.intake).toBe('2026-10')
    expect(out.reminderPrefs).toEqual({ email: true })
  })
})

describe('upsertConsents', () => {
  it('stamps the privacy version on the profile and returns the granted scopes', async () => {
    const db = makeDb([
      (t) => (t.includes('insert into public.consents') ? [] : undefined),
      (t) => (t.includes('select scope from public.consents') ? [{ scope: 'assistant' }] : undefined),
      (t) => (t.includes('privacy_version from public.profiles') ? [{ privacy_version: '2026-12-02' }] : undefined),
      (t) => (t.includes('from public.profiles') ? [profileRow()] : undefined),
    ])
    const out = await upsertConsents(asSql(db), USER, {
      schemaVersion: 1, privacyVersion: '2026-12-02',
      scopes: [{ scope: 'assistant', granted: true }, { scope: 'telemetry', granted: false }],
    })
    expect(out.scopes).toEqual(['assistant'])
    const stamp = db.statements.find((t) => t.startsWith('update public.profiles'))!
    expect(stamp).toContain('privacy_version')
  })
  it('skips the insert entirely for an empty scopes array', async () => {
    const db = makeDb([
      (t) => (t.includes('select scope from public.consents') ? [] : undefined),
      (t) => (t.includes('from public.profiles') ? [profileRow()] : undefined),
    ])
    await upsertConsents(asSql(db), USER, { schemaVersion: 1, privacyVersion: '2026-12-02', scopes: [] })
    expect(db.statements.some((t) => t.includes('insert into public.consents'))).toBe(false)
  })
})
