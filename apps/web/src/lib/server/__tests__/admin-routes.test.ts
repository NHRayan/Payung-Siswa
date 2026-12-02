// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi, beforeEach } from 'vitest'

// The admin session: aal2 with a TOTP verified one minute ago, so the recent
// TOTP gate passes in tests that exercise the destructive paths.
const nowSec = Math.floor(Date.now() / 1000)
const adminUser = { id: 'a-1234567890abcdef', email: 'owner@example.test', aal: 'aal2', amr: [{ method: 'totp', timestamp: nowSec - 60 }] }
const mfaUser = { id: 'a-1234567890abcdef', email: 'owner@example.test', aal: 'aal1', amr: [] }

let currentUser: typeof adminUser | null = adminUser

vi.mock('next/server', () => ({ after: (fn: () => unknown) => { void Promise.resolve().then(fn).catch(() => {}) } }))
vi.mock('@/lib/server/env', () => ({ env: () => ({
  CRON_SECRET: 'a'.repeat(32), RATE_LIMIT_SALT: 'rate-salt', SUPABASE_URL: 'https://sup.example',
  SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service',
  SITE_URL: 'https://payung.example', ALLOWED_ORIGINS: 'https://payung.example',
  RELEASE_SHA: 'dev', DATABASE_URL: 'postgres://x', DATABASE_SSL: 'false',
}) }))
vi.mock('@/lib/server/settings', () => ({ getSettings: async () => ({ telemetry_enabled: true, accounts_required: false, maintenance: false, assistant_mode: 'lite', email_daily_budget: 250, privacy_version: '2026-12-01', flags: {} }), clearSettingsCache: () => {} }))
vi.mock('@/lib/server/auth', async () => {
  const { ApiError } = await import('@/lib/server/errors')
  return {
    getUser: async () => currentUser,
    requireAdmin: async (u: unknown) => {
      const user = u as typeof adminUser
      if (!user) throw new ApiError('UNAUTHENTICATED', 'Sign in required.')
      if (user.aal !== 'aal2') throw new ApiError('MFA_REQUIRED', 'A second factor is required.')
      return user
    },
    requireRecentTotp: (u: typeof adminUser) => {
      const stamps = u.amr.filter((a) => a.method === 'totp' && typeof a.timestamp === 'number').map((a) => a.timestamp as number)
      if (!stamps.length || nowSec - Math.max(...stamps) > 600) throw new ApiError('MFA_REQUIRED', 'Confirm with your authenticator app again.')
    },
  }
})

const UUID = '7c1f3a5e-2b8d-4c6a-9e0f-1a2b3c4d5e60'
const FP = '5a4d3f2b1c0e9a8b7c6d5e4f3a2b1c0d9e8f7a6b'
const statements: string[] = []
const UUID_ROW = {
  id: UUID, email: 'student@example.test', locale: 'en', campus: 'kl', disabled: false,
  created_at: new Date('2026-12-01T00:00:00Z'), last_seen_at: null,
  obligation_count: 1, consent_scopes: ['telemetry'],
}
const stubDb = Object.assign(
  // The audit action arrives as an interpolated parameter, so the stub records
  // both the SQL text and the argument values.
  async function db(strings: TemplateStringsArray, ...values: unknown[]) {
    const text = strings.join('$?')
    statements.push(text.trim(), ...values.filter((v) => typeof v === 'string').map((v) => v as string))
    if (text.includes('rate_limit_check')) return [{ ok: true }]
    if (text.includes('write_audit')) return [{ id: 1 }]
    if (text.includes('update public.profiles set disabled')) return [{ id: UUID }]
    if (text.includes('update public.error_groups')) return [{ fingerprint: FP }]
    if (text.includes('update public.problem_reports')) return [{ id: UUID }]
    if (text.includes('from public.profiles p where p.id')) return [UUID_ROW]
    if (text.includes('from public.profiles p')) return []
    return []
  },
  { json: (v: unknown) => v },
)
vi.mock('@/lib/server/sql', () => ({ sql: () => stubDb }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { admin: { deleteUser: async () => ({ error: null }) } } }) }))

import { GET as overviewGET } from '../../../app/api/v1/admin/overview/route'
import { GET as usersGET } from '../../../app/api/v1/admin/users/route'
import { GET as userDetailGET, PATCH as userPATCH, DELETE as userDELETE } from '../../../app/api/v1/admin/users/[id]/route'
import { GET as errorsGET } from '../../../app/api/v1/admin/errors/route'
import { PATCH as errorPATCH } from '../../../app/api/v1/admin/errors/[fingerprint]/route'
import { GET as problemsGET } from '../../../app/api/v1/admin/problems/route'
import { PATCH as problemPATCH } from '../../../app/api/v1/admin/problems/[id]/route'
import { GET as settingsGET, PUT as settingsPUT } from '../../../app/api/v1/admin/settings/route'
import { GET as healthGET } from '../../../app/api/v1/admin/health/route'

const req = (path: string, method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://x${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })

beforeEach(() => { vi.clearAllMocks(); statements.length = 0; currentUser = adminUser })

describe('admin route auth', () => {
  it('blocks an aal1 session on every admin route', async () => {
    currentUser = mfaUser
    for (const r of [overviewGET, usersGET, healthGET, settingsGET, errorsGET, problemsGET]) {
      const res = await r(req('/api/v1/admin/overview', 'GET'))
      expect(res.status).toBe(403)
    }
  })
})

describe('GET /api/v1/admin/* reads', () => {
  it('overview returns the shape', async () => {
    const res = await overviewGET(req('/api/v1/admin/overview', 'GET'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.versions.contract).toBe('2.5.0')
  })
  it('users parses query params and returns the page shape', async () => {
    const res = await usersGET(req('/api/v1/admin/users?q=student&limit=20', 'GET'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ data: [], nextCursor: null })
  })
  it('users rejects a limit above 100', async () => {
    const res = await usersGET(req('/api/v1/admin/users?limit=500', 'GET'))
    expect([400, 429]).toContain(res.status)
  })
  it('health returns latency and db size', async () => {
    const res = await healthGET(req('/api/v1/admin/health', 'GET'))
    expect(res.status).toBe(200)
    expect((await res.json()).db).toBeDefined()
  })
  it('settings returns the settings document', async () => {
    const res = await settingsGET(req('/api/v1/admin/settings', 'GET'))
    expect(res.status).toBe(200)
    expect((await res.json()).assistant_mode).toBe('lite')
  })
  it('errors validates the status filter', async () => {
    const bad = await errorsGET(req('/api/v1/admin/errors?status=banana', 'GET'))
    expect(bad.status).toBe(400)
    const good = await errorsGET(req('/api/v1/admin/errors', 'GET'))
    expect(good.status).toBe(200)
  })
  it('problems validates the status filter', async () => {
    const bad = await problemsGET(req('/api/v1/admin/problems?status=banana', 'GET'))
    expect(bad.status).toBe(400)
    const good = await problemsGET(req('/api/v1/admin/problems?status=open', 'GET'))
    expect(good.status).toBe(200)
  })
})

describe('admin users detail', () => {
  it('GET detail audits the view and returns 404 for a bad id', async () => {
    const res = await userDetailGET(req(`/api/v1/admin/users/${UUID}`, 'GET'))
    expect(res.status).toBe(200)
    // The SQL text and the interpolated action land as separate recorded entries.
    expect(statements.some((t) => t.includes('write_audit'))).toBe(true)
    expect(statements).toContain('user.view')
    expect(statements).toContain(UUID)
    const bad = await userDetailGET(req('/api/v1/admin/users/not-a-uuid', 'GET'))
    expect(bad.status).toBe(404)
  })
  it('PATCH disable audits user.disable', async () => {
    const res = await userPATCH(req(`/api/v1/admin/users/${UUID}`, 'PATCH', { disabled: true }, { origin: 'https://payung.example' }))
    expect(res.status).toBe(200)
    expect(statements.some((t) => t.includes('user.disable'))).toBe(true)
  })
  it('PATCH with a stale TOTP is rejected', async () => {
    currentUser = { ...adminUser, amr: [{ method: 'totp', timestamp: nowSec - 3600 }] }
    const res = await userPATCH(req(`/api/v1/admin/users/${UUID}`, 'PATCH', { disabled: true }, { origin: 'https://payung.example' }))
    expect(res.status).toBe(403)
    expect((await res.json()).error.code).toBe('MFA_REQUIRED')
  })
  it('DELETE deletes data and the auth user', async () => {
    const res = await userDELETE(req(`/api/v1/admin/users/${UUID}`, 'DELETE', undefined, { origin: 'https://payung.example' }))
    expect(res.status).toBe(200)
    expect(statements.some((t) => t.includes('delete_user_data'))).toBe(true)
  })
})

describe('admin errors and problems writes', () => {
  it('PATCH error group validates the fingerprint and audits', async () => {
    const res = await errorPATCH(req(`/api/v1/admin/errors/${FP}`, 'PATCH', { schemaVersion: 1, status: 'resolved' }, { origin: 'https://payung.example' }))
    expect(res.status).toBe(200)
    expect(statements.some((t) => t.includes('error.status'))).toBe(true)
    const bad = await errorPATCH(req('/api/v1/admin/errors/zz', 'PATCH', { schemaVersion: 1, status: 'resolved' }, { origin: 'https://payung.example' }))
    expect(bad.status).toBe(404)
  })
  it('PATCH problem audits the status change', async () => {
    const res = await problemPATCH(req(`/api/v1/admin/problems/${UUID}`, 'PATCH',
      { schemaVersion: 1, status: 'replied', adminNotes: 'ok' }, { origin: 'https://payung.example' }))
    expect(res.status).toBe(200)
    expect(statements.some((t) => t.includes('problem.update'))).toBe(true)
  })
})

describe('PUT /api/v1/admin/settings', () => {
  const valid = {
    schemaVersion: 1,
    settings: {
      maintenance: false, accounts_required: false, telemetry_enabled: true, assistant_mode: 'lite',
      email_daily_budget: 250, privacy_version: '2026-12-01', flags: {},
    },
  }
  it('upserts every settings key and clears the cache', async () => {
    const res = await settingsPUT(req('/api/v1/admin/settings', 'PUT', valid, { origin: 'https://payung.example' }))
    expect(res.status).toBe(200)
    expect(statements.filter((t) => t.includes('insert into public.app_settings')).length).toBe(7)
    expect(statements.some((t) => t.includes('settings.update'))).toBe(true)
  })
  it('rejects an invalid settings document', async () => {
    const res = await settingsPUT(req('/api/v1/admin/settings', 'PUT',
      { ...valid, settings: { ...valid.settings, email_daily_budget: 999999 } }, { origin: 'https://payung.example' }))
    expect(res.status).toBe(400)
  })
})
