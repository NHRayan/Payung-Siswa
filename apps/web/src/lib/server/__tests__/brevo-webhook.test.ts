// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/server/env', () => ({ env: () => ({
  RATE_LIMIT_SALT: 'salt-salt-salt', SITE_URL: 'https://payung.example',
  BREVO_WEBHOOK_SECRET: 'b'.repeat(32), BREVO_API_KEY: 'key',
  CRON_SECRET: 'a'.repeat(32), SUPABASE_URL: 'https://sup.example', SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service', ALLOWED_ORIGINS: 'https://payung.example', DATABASE_URL: 'x', DATABASE_SSL: 'false',
}) }))

const statements: string[] = []
const values: unknown[] = []
const stubDb = Object.assign(
  async function db(strings: TemplateStringsArray, ...vals: unknown[]) {
    statements.push(strings.join('$?').trim())
    values.push(...vals)
    return []
  },
  { json: (v: unknown) => v },
)
vi.mock('@/lib/server/sql', () => ({ sql: () => stubDb }))

import { POST } from '../../../app/api/webhooks/brevo/route'

const now = new Date()
const req = (events: unknown, token = 'b'.repeat(32)) =>
  new Request('https://x/api/webhooks/brevo', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(events) })

beforeEach(() => { vi.clearAllMocks(); statements.length = 0; values.length = 0 })

describe('POST /api/webhooks/brevo', () => {
  it('rejects a bad secret', async () => {
    const res = await POST(req([{ event: 'delivered', email: 'a@example.test' }], 'wrong-token'))
    expect(res.status).toBe(401)
  })
  it('rejects a non-array body', async () => {
    const res = await POST(req({ event: 'delivered' }))
    expect(res.status).toBe(400)
  })
  it('marks a delivered event', async () => {
    const res = await POST(req([{ event: 'delivered', email: 'a@example.test', messageId: 'm1', date: now.toISOString() }]))
    expect(res.status).toBe(200)
    expect((await res.json()).applied).toBe(1)
    expect(statements.some((t) => t.includes("set status = 'delivered'"))).toBe(true)
  })
  it('suppresses a hard bounce and marks the outbox', async () => {
    const res = await POST(req([{ event: 'hard_bounce', email: 'b@example.test', date: now.toISOString() }]))
    expect(res.status).toBe(200)
    expect(statements.some((t) => t.includes('insert into public.email_suppressions'))).toBe(true)
    expect(values).toContain('hard_bounce')
    expect(statements.some((t) => t.includes("set status = 'suppressed'"))).toBe(true)
  })
  it('maps spam to a complaint suppression', async () => {
    await POST(req([{ event: 'spam', email: 'c@example.test', date: now.toISOString() }]))
    expect(values).toContain('complaint')
  })
  it('refuses a replayed event older than 5 minutes', async () => {
    const old = new Date(Date.now() - 10 * 60_000).toISOString()
    const res = await POST(req([{ event: 'delivered', email: 'a@example.test', date: old }]))
    expect((await res.json()).applied).toBe(0)
  })
  it('ignores unknown event types', async () => {
    const res = await POST(req([{ event: 'weird_event', email: 'a@example.test', date: now.toISOString() }]))
    expect((await res.json()).applied).toBe(0)
  })
})
