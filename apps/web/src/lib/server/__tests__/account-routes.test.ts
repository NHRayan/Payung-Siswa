// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi, beforeEach } from 'vitest'

const user = { id: 'u-1234567890abcdef', email: 'a@example.test', aal: 'aal1', amr: [] }

vi.mock('next/server', () => ({ after: (fn: () => unknown) => { void Promise.resolve().then(fn).catch(() => {}) } }))
vi.mock('@/lib/server/env', () => ({ env: () => ({
  CRON_SECRET: 'a'.repeat(32), RATE_LIMIT_SALT: 'rate-salt', SUPABASE_URL: 'https://sup.example',
  SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service',
  SITE_URL: 'https://payung.example', ALLOWED_ORIGINS: 'https://payung.example',
}) }))
vi.mock('@/lib/server/sql', () => ({ sql: () => stubDb }))
vi.mock('@/lib/server/settings', () => ({ getSettings: async () => ({ telemetry_enabled: true, accounts_required: false, maintenance: false, assistant_mode: 'lite', email_daily_budget: 250, privacy_version: '1', flags: {} }) }))
vi.mock('@/lib/server/auth', () => ({ getUser: async () => user }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { admin: { deleteUser: async () => ({ error: null }) } } }) }))
vi.mock('@/lib/server/claim', async (orig) => {
  const real = await orig<typeof import('../claim')>()
  return { ...real, claimAll: vi.fn(async () => ({ changes: [{ index: 0, action: 'created', obligationId: 'ob-1' }] })) }
})

const stubDb = Object.assign(
  async function db(strings: TemplateStringsArray) {
    const text = strings.join('$?')
    if (text.includes('count(*)')) return [{ n: 0 }]
    if (text.includes('rate_limit_check')) return [{ ok: true }]
    return []
  },
  { json: (v: unknown) => v },
)

import { POST as claimPOST } from '../../../app/api/v1/sync/claim/route'
import { GET as exportGET } from '../../../app/api/v1/me/export/route'
import { DELETE as meDELETE } from '../../../app/api/v1/me/route'

const req = (path: string, method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://x${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })

const validClaim = { schemaVersion: 1, items: [{ type: 'student_pass', expiry: '2027-03-15', label: null, updatedAt: '2026-12-01T08:00:00.000Z' }] }

describe('POST /api/v1/sync/claim', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('accepts a valid batch and returns the changes', async () => {
    const res = await claimPOST(req('/api/v1/sync/claim', 'POST', validClaim, { origin: 'https://payung.example' }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ changes: [{ index: 0, action: 'created', obligationId: 'ob-1' }] })
  })
  it('rejects an invalid schema version', async () => {
    const res = await claimPOST(req('/api/v1/sync/claim', 'POST', { schemaVersion: 99, items: validClaim.items }, { origin: 'https://payung.example' }))
    expect([400, 429]).toContain(res.status)
  })
  it('rejects an empty items array', async () => {
    const res = await claimPOST(req('/api/v1/sync/claim', 'POST', { schemaVersion: 1, items: [] }, { origin: 'https://payung.example' }))
    expect([400, 429]).toContain(res.status)
  })
})

describe('GET /api/v1/me/export', () => {
  it('returns a JSON attachment', async () => {
    const res = await exportGET(req('/api/v1/me/export', 'GET'))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toMatch(/^attachment; filename="payung-siswa-data-/)
    const body = await res.json()
    expect(Object.keys(body)).toContain('exportedAt')
    expect(res.headers.get('cache-control')).toBe('no-store')
  })
})

describe('DELETE /api/v1/me', () => {
  it('returns ok for the signed-in user', async () => {
    const res = await meDELETE(req('/api/v1/me', 'DELETE', undefined, { origin: 'https://payung.example' }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
  })
})
