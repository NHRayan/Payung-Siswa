// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { scrubText, looksSensitive, normalizeQuery } from '../scrub'
import { queueDueReminders } from '../reminders'
import { POST } from '../../../app/api/v1/me/unsubscribe/route'
import { signUnsubscribe } from '../email'

vi.mock('../env', () => ({ env: () => ({
  RATE_LIMIT_SALT: 'salt-salt-salt', SITE_URL: 'https://payung.example',
  CRON_SECRET: 'a'.repeat(32), SUPABASE_URL: 'https://sup.example', SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service', ALLOWED_ORIGINS: 'https://payung.example', DATABASE_URL: 'x', DATABASE_SSL: 'false',
}) }))

const USER = '7c1f3a5e-2b8d-4c6a-9e0f-1a2b3c4d5e60'
const statements: string[] = []
const values: unknown[] = []
let profileExists = true
const stubDb = Object.assign(
  async function db(strings: TemplateStringsArray, ...vals: unknown[]) {
    statements.push(strings.join('$?').trim())
    values.push(...vals)
    const text = strings.join('$?')
    if (profileExists && text.includes('from public.profiles where id')) {
      return [{ id: USER, email: 'a@example.test' }]
    }
    return []
  },
  { json: (v: unknown) => v },
)
vi.mock('../sql', () => ({ sql: () => stubDb }))

beforeEach(() => { vi.clearAllMocks(); statements.length = 0; values.length = 0; profileExists = true })

describe('scrubbing (hardened)', () => {
  it('removes RM amounts with separators', () => {
    expect(scrubText('I paid RM1,170 at the office')).not.toContain('1,170')
    expect(scrubText('the fine is rm 150 total')).not.toContain('150')
  })
  it('removes NRIC-style 12-digit ids', () => {
    expect(scrubText('my ic is 901230145567 ok')).toContain('[id]')
    expect(scrubText('ic 901230-14-5567 please')).toContain('[id]')
  })
  it('still removes emails, phones and passport-like strings', () => {
    expect(scrubText('mail john@example.com')).toBe('mail [email]')
    expect(scrubText('call +60 12-345 6789')).toContain('[phone]')
    expect(scrubText('passport AB1234567')).toContain('[id]')
  })
  it('keeps ordinary dates and day counts — context the team needs', () => {
    expect(scrubText('renew by 2027-03-15 please')).toBe('renew by 2027-03-15 please')
    expect(scrubText('my pass expires in 20 days')).toBe('my pass expires in 20 days')
  })
  it('looksSensitive and normalizeQuery follow the new rules', () => {
    expect(looksSensitive('fine RM1,170')).toBe(true)
    expect(looksSensitive('expires in 20 days')).toBe(false)
    expect(normalizeQuery('rm150 fine')).toBeNull()
    expect(normalizeQuery('student pass renewal')).toBe('student pass renewal')
  })
})

describe('queueDueReminders eligibility', () => {
  it('marks only the reminders it actually queued as sent', async () => {
    // Eligible row returned by the join.
    const rows = [{ id: 'r1', user_id: USER, kind: 'expiry', email: 'a@example.test', locale: 'en' }]
    let insertSeen = false
    const db = Object.assign(
      async function db(strings: TemplateStringsArray, ...vals: unknown[]) {
        const text = strings.join('$?').trim()
        statements.push(text)
        if (text.includes('from public.reminders r')) return rows
        if (text.includes('insert into public.email_outbox')) { insertSeen = true; return [] }
        if (text.includes('update public.reminders')) {
          // The where clause must scope to the queued ids, not all of today's rows.
          expect(text).toContain('id in')
          return []
        }
        return []
      },
      { json: (v: unknown) => v },
    )
    const n = await queueDueReminders(db as unknown as import('../sql').Sql, '2026-12-03')
    expect(n).toBe(1)
    expect(insertSeen).toBe(true)
  })
  it('returns 0 and writes nothing when nobody is eligible', async () => {
    const db = Object.assign(
      async function db(strings: TemplateStringsArray) {
        const text = strings.join('$?').trim()
        statements.push(text)
        if (text.includes('from public.reminders r')) return []
        throw new Error('no writes expected when nothing is eligible')
      },
      { json: (v: unknown) => v },
    )
    expect(await queueDueReminders(db as unknown as import('../sql').Sql, '2026-12-03')).toBe(0)
  })
})

describe('POST /api/v1/me/unsubscribe (RFC 8058 one-click)', () => {
  it('a valid POST token unsubscribes just like GET', async () => {
    const t = signUnsubscribe(USER, 'email_reminders', Date.now())
    const res = await POST(new Request(`https://x/api/v1/me/unsubscribe?u=${USER}&t=${t}`, { method: 'POST' }))
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('unsubscribed')
    expect(statements.some((s) => s.includes('insert into public.consents'))).toBe(true)
    expect(statements.some((s) => s.includes('insert into public.email_suppressions'))).toBe(true)
  })
  it('a bad POST token is refused', async () => {
    const res = await POST(new Request(`https://x/api/v1/me/unsubscribe?u=${USER}&t=garbage`, { method: 'POST' }))
    expect(res.status).toBe(410)
  })
})
