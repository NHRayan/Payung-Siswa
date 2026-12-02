// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { signUnsubscribe } from '../email'
import { digestAlerts, decideDigest, type DigestQuery } from '../digest'
import { GET } from '../../../app/api/v1/me/unsubscribe/route'

vi.mock('../env', () => ({ env: () => ({
  RATE_LIMIT_SALT: 'salt-salt-salt', SITE_URL: 'https://payung.example',
  CRON_SECRET: 'a'.repeat(32), SUPABASE_URL: 'https://sup.example', SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service', ALLOWED_ORIGINS: 'https://payung.example', DATABASE_URL: 'x', DATABASE_SSL: 'false',
}) }))

const USER = '7c1f3a5e-2b8d-4c6a-9e0f-1a2b3c4d5e60'
const statements: string[] = []
const values: unknown[] = []
// Tests can flip this to make the profile lookup find nothing.
let profileExists = true
const stubDb = Object.assign(
  async function db(strings: TemplateStringsArray, ...vals: unknown[]) {
    statements.push(strings.join('$?').trim())
    values.push(...vals)
    const text = strings.join('$?')
    if (profileExists && text.includes('from public.profiles where id')) {
      // One merged query returns id and email together.
      return [{ id: USER, email: 'a@example.test' }]
    }
    return []
  },
  { json: (v: unknown) => v },
)
vi.mock('../sql', () => ({ sql: () => stubDb }))

const req = (url: string) => new Request(url, { method: 'GET' })
const token = (forUser = USER, scope = 'email_reminders') => signUnsubscribe(forUser, scope, Date.now())

beforeEach(() => { vi.clearAllMocks(); statements.length = 0; values.length = 0 })

describe('GET /api/v1/me/unsubscribe', () => {
  it('a valid token revokes the consent and suppresses the address', async () => {
    const res = await GET(req(`https://x/api/v1/me/unsubscribe?u=${USER}&t=${token()}`))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('text/plain')
    expect(await res.text()).toContain('unsubscribed')
    // Consent revoked (scope and granted are SQL literals in the upsert) ...
    const consentUpsert = statements.find((t) => t.includes('insert into public.consents'))!
    expect(consentUpsert).toContain("'email_reminders', false")
    // ... and the address suppressed.
    const suppression = statements.find((t) => t.includes('insert into public.email_suppressions'))!
    expect(suppression).toContain("'complaint'")
  })
  it('rejects a garbage user id', async () => {
    const res = await GET(req(`https://x/api/v1/me/unsubscribe?u=not-a-uuid&t=${token()}`))
    expect(res.status).toBe(400)
  })
  it('a token for a different user does not verify (410 gone, not 200)', async () => {
    const res = await GET(req(`https://x/api/v1/me/unsubscribe?u=${USER}&t=${token('other-user-1234567890')}`))
    expect(res.status).toBe(410)
  })
  it('an expired token is gone', async () => {
    const expired = signUnsubscribe(USER, 'email_reminders', Date.now() - 31 * 24 * 3_600_000)
    const res = await GET(req(`https://x/api/v1/me/unsubscribe?u=${USER}&t=${expired}`))
    expect(res.status).toBe(410)
  })
  it('a missing token is rejected', async () => {
    const res = await GET(req(`https://x/api/v1/me/unsubscribe?u=${USER}`))
    expect(res.status).toBe(400)
  })
  it('an unknown user 404s', async () => {
    profileExists = false
    const UNKNOWN = '00000000-0000-0000-0000-00000000000f'
    const res = await GET(req(`https://x/api/v1/me/unsubscribe?u=${UNKNOWN}&t=${token(UNKNOWN)}`))
    expect(res.status).toBe(404)
    profileExists = true
  })
})



describe('digest alert rules', () => {
  const quiet: DigestQuery = {
    newErrorGroups: 0, failedSteps: 0, cronAgeHours: 2, dbBytes: 100 * 1024 * 1024,
    sentToday: 10, budget: 250, bounced: 0, sentTotal: 50, ruleSetAgeDays: 5,
  }
  it('a quiet day sends nothing', () => {
    expect(decideDigest(quiet, false)).toEqual({ shouldSend: false, body: '' })
  })
  it('each alert condition fires on its own', () => {
    expect(digestAlerts({ ...digestInputsOf(quiet), newErrorGroups: 2 })).toHaveLength(1)
    expect(digestAlerts({ ...digestInputsOf(quiet), failedSteps: 1 })).toHaveLength(1)
    expect(digestAlerts({ ...digestInputsOf(quiet), cronAgeHours: 30 })).toHaveLength(1)
    expect(digestAlerts({ ...digestInputsOf(quiet), dbUsagePct: 75 })).toHaveLength(1)
    expect(digestAlerts({ ...digestInputsOf(quiet), emailBudgetPct: 90 })).toHaveLength(1)
    expect(digestAlerts({ ...digestInputsOf(quiet), bouncePct: 6 })).toHaveLength(1)
    expect(digestAlerts({ ...digestInputsOf(quiet), staleRulesDays: 40 })).toHaveLength(1)
  })
  it('no alert fires under its threshold', () => {
    expect(digestAlerts({ ...digestInputsOf(quiet), cronAgeHours: 25 })).toHaveLength(0)
    expect(digestAlerts({ ...digestInputsOf(quiet), dbUsagePct: 69 })).toHaveLength(0)
    expect(digestAlerts({ ...digestInputsOf(quiet), emailBudgetPct: 79 })).toHaveLength(0)
    expect(digestAlerts({ ...digestInputsOf(quiet), bouncePct: 5 })).toHaveLength(0)
    expect(digestAlerts({ ...digestInputsOf(quiet), staleRulesDays: 30 })).toHaveLength(0)
  })
  it('the once-a-day gate blocks a second send even with alerts', () => {
    const alerts: DigestQuery = { ...quiet, newErrorGroups: 3 }
    expect(decideDigest(alerts, true).shouldSend).toBe(false)
    expect(decideDigest(alerts, false).shouldSend).toBe(true)
  })
  it('all alerts at once produce one body with every line', () => {
    const q: DigestQuery = { ...quiet, newErrorGroups: 1, failedSteps: 2, cronAgeHours: 40, dbBytes: 400 * 1024 * 1024, sentToday: 240, bounced: 10, sentTotal: 50, ruleSetAgeDays: 45 }
    const d = decideDigest(q, false)
    expect(d.shouldSend).toBe(true)
    expect(d.body.split('\n')).toHaveLength(7)
  })
})

function digestInputsOf(q: DigestQuery) {
  return {
    newErrorGroups: q.newErrorGroups, failedSteps: q.failedSteps, cronAgeHours: q.cronAgeHours,
    dbUsagePct: 10, emailBudgetPct: 10, bouncePct: 1, staleRulesDays: 1,
  }
}
