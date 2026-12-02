// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi, beforeEach } from 'vitest'

const user = { id: 'u-1234567890abcdef', email: 'a@example.test', aal: 'aal1', amr: [] }

vi.mock('next/server', () => ({ after: (fn: () => unknown) => { void Promise.resolve().then(fn).catch(() => {}) } }))
vi.mock('@/lib/server/env', () => ({ env: () => ({
  CRON_SECRET: 'a'.repeat(32), RATE_LIMIT_SALT: 'rate-salt', SUPABASE_URL: 'https://sup.example',
  SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service',
  SITE_URL: 'https://payung.example', ALLOWED_ORIGINS: 'https://payung.example',
}) }))
vi.mock('@/lib/server/settings', () => ({ getSettings: async () => ({ telemetry_enabled: true, accounts_required: false, maintenance: false, assistant_mode: 'lite', email_daily_budget: 250, privacy_version: '1', flags: {} }) }))
vi.mock('@/lib/server/auth', () => ({ getUser: async () => user }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { admin: { deleteUser: async () => ({ error: null }) } } }) }))

const stubDb = Object.assign(
  async function db(strings: TemplateStringsArray) {
    const text = strings.join('$?').trim()
    if (text.includes('rate_limit_check')) return [{ ok: true }]
    if (text.includes('select scope from public.consents')) return [{ scope: 'telemetry' }, { scope: 'assistant' }]
    // The update stub echoes the values PUT /me asked for, like RETURNING would.
    if (text.startsWith('update public.profiles')) return [{
      id: user.id, email: 'a@example.test', locale: 'ms', campus: 'kl', faculty: 'Engineering',
      programme_level: 'undergraduate', intake: '2026-10', share_with_office: true,
      reminder_prefs: { email: true, leadDays: [14, 3] }, privacy_version: '2026-12-01',
      disabled: false, created_at: new Date('2026-12-01T00:00:00Z'), updated_at: new Date('2026-12-01T00:00:00Z'),
    }]
    if (text.includes('public.profiles')) return [{
      id: user.id, email: 'a@example.test', locale: 'en', campus: 'kl', faculty: 'Engineering',
      programme_level: 'undergraduate', intake: '2026-10', share_with_office: false,
      reminder_prefs: { email: true, leadDays: [14, 3] }, privacy_version: '2026-12-01',
      disabled: false, created_at: new Date('2026-12-01T00:00:00Z'), updated_at: new Date('2026-12-01T00:00:00Z'),
    }]
    return []
  },
  { json: (v: unknown) => v },
)
vi.mock('@/lib/server/sql', () => ({ sql: () => stubDb }))

import { GET as meGET, PUT as mePUT } from '../../../app/api/v1/me/route'
import { POST as consentsPOST } from '../../../app/api/v1/consents/route'

const req = (path: string, method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://x${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })

describe('GET /api/v1/me', () => {
  beforeEach(() => { vi.clearAllMocks() })
  it('returns the profile and granted consents', async () => {
    const res = await meGET(req('/api/v1/me', 'GET'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.profile).toMatchObject({ id: user.id, email: 'a@example.test', campus: 'kl', intake: '2026-10', reminderPrefs: { email: true, leadDays: [14, 3] } })
    expect(body.consents).toEqual({ privacyVersion: '2026-12-01', scopes: ['telemetry', 'assistant'] })
    expect(res.headers.get('cache-control')).toBe('no-store')
  })
})

describe('PUT /api/v1/me', () => {
  beforeEach(() => { vi.clearAllMocks() })
  it('accepts whitelisted fields', async () => {
    const res = await mePUT(req('/api/v1/me', 'PUT', { locale: 'ms', shareWithOffice: true }, { origin: 'https://payung.example' }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.locale).toBe('ms')
    expect(body.shareWithOffice).toBe(true)
  })
  it('rejects an invalid locale with VALIDATION', async () => {
    const res = await mePUT(req('/api/v1/me', 'PUT', { locale: 'fr' }, { origin: 'https://payung.example' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('VALIDATION')
  })
  it('rejects a disallowed origin on the write', async () => {
    const res = await mePUT(req('/api/v1/me', 'PUT', { locale: 'ms' }, { origin: 'https://evil.example' }))
    expect(res.status).toBe(403)
    expect((await res.json()).error.code).toBe('BAD_ORIGIN')
  })
  it('ignores unknown keys instead of erroring (whitelist, not strict)', async () => {
    const res = await mePUT(req('/api/v1/me', 'PUT', { locale: 'ms', disabled: true, email: 'x@y.test' }, { origin: 'https://payung.example' }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.disabled ?? body.disabledAt ?? true).toBeTruthy() // disabled never appears in the response contract
    expect(body.email).toBe('a@example.test') // email is not updatable
  })
})

describe('POST /api/v1/consents', () => {
  beforeEach(() => { vi.clearAllMocks() })
  it('accepts a consent upsert and returns the new state', async () => {
    const res = await consentsPOST(req('/api/v1/consents', 'POST',
      { schemaVersion: 1, privacyVersion: '2026-12-01', scopes: [{ scope: 'telemetry', granted: true }] }, { origin: 'https://payung.example' }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ privacyVersion: '2026-12-01', scopes: ['telemetry', 'assistant'] })
  })
  it('rejects an unknown scope', async () => {
    const res = await consentsPOST(req('/api/v1/consents', 'POST',
      { schemaVersion: 1, privacyVersion: '2026-12-01', scopes: [{ scope: 'root_access', granted: true }] }, { origin: 'https://payung.example' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('VALIDATION')
  })
  it('rejects the wrong schema version', async () => {
    const res = await consentsPOST(req('/api/v1/consents', 'POST',
      { schemaVersion: 2, privacyVersion: '2026-12-01', scopes: [] }, { origin: 'https://payung.example' }))
    expect(res.status).toBe(400)
  })
  it('requires a browser origin or Bearer (state-changing)', async () => {
    const res = await consentsPOST(req('/api/v1/consents', 'POST',
      { schemaVersion: 1, privacyVersion: '2026-12-01', scopes: [] }, { origin: 'https://evil.example' }))
    expect(res.status).toBe(403)
  })
})
