// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi, beforeEach } from 'vitest'

const state = {
  rateAllowed: true,
  rateKeys: [] as string[],
  disabled: false,
  sendError: null as null | { status?: number; code?: string },
  verifyError: null as null | { message: string },
  signInCalls: [] as unknown[],
  verifyCalls: [] as unknown[],
  signOutCalls: 0,
  jar: new Map<string, { value: string; options: Record<string, unknown> }>(),
}

vi.mock('next/server', () => ({ after: (fn: () => unknown) => { void Promise.resolve().then(fn).catch(() => {}) } }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    getAll: () => [...state.jar].map(([name, v]) => ({ name, value: v.value })),
    set: (name: string, value: string, options: Record<string, unknown>) => { state.jar.set(name, { value, options }) },
  }),
}))
vi.mock('@/lib/server/env', () => ({ env: () => ({
  CRON_SECRET: 'a'.repeat(32), RATE_LIMIT_SALT: 'rate-salt-rate-salt', SUPABASE_URL: 'https://sup.example',
  SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service',
  SITE_URL: 'https://payung.example', ALLOWED_ORIGINS: 'https://payung.example',
}) }))
vi.mock('@/lib/server/settings', () => ({ getSettings: async () => ({ maintenance: false }) }))
vi.mock('@/lib/server/sql', () => ({ sql: () => stubDb }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { signInWithOtp: async (a: unknown) => { state.signInCalls.push(a); return { error: state.sendError } } } }),
}))
vi.mock('@supabase/ssr', () => ({
  createServerClient: (_u: string, _k: string, opts: { cookies: { setAll: (l: unknown[]) => Promise<void> | void } }) => ({
    auth: {
      verifyOtp: async (a: unknown) => {
        state.verifyCalls.push(a)
        if (state.verifyError) return { data: { user: null, session: null }, error: state.verifyError }
        await opts.cookies.setAll([{ name: 'sb-ref-auth-token', value: 'tok', options: { maxAge: 3600, httpOnly: false, sameSite: 'none' } }])
        return { data: { user: { id: 'u-1', email: 'a@example.test' }, session: { access_token: 't' } }, error: null }
      },
      signOut: async () => { state.signOutCalls++; return { error: null } },
    },
  }),
}))

const stubDb = Object.assign(
  async function db(strings: TemplateStringsArray, ...values: unknown[]) {
    const text = strings.join('$?')
    if (text.includes('rate_limit_check')) { state.rateKeys.push(String(values[0])); const key = String(values[0]); return [{ ok: state.rateAllowed || !key.includes(':e:') }] }
    if (text.includes('select disabled')) return [{ disabled: state.disabled }]
    return []
  },
  { json: (v: unknown) => v },
)

import { POST as signInPOST } from '../../../app/api/v1/me/sign-in/route'
import { POST as verifyPOST } from '../../../app/api/v1/me/verify/route'
import { GET as confirmGET } from '../../../app/api/v1/me/confirm/route'
import { POST as signOutPOST } from '../../../app/api/v1/me/sign-out/route'
import { safeNextPath, hardenCookie, mapSendError } from '../session'

const ORIGIN = { origin: 'https://payung.example', 'content-type': 'application/json' }
const post = (path: string, body?: unknown, headers: Record<string, string> = ORIGIN) =>
  new Request(`https://payung.example${path}`, { method: 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) })

beforeEach(() => {
  state.rateAllowed = true; state.rateKeys = []; state.disabled = false; state.sendError = null; state.verifyError = null
  state.signInCalls = []; state.verifyCalls = []; state.signOutCalls = 0; state.jar.clear()
})

describe('safeNextPath', () => {
  it('keeps plain same-site paths', () => {
    expect(safeNextPath('/en/me')).toBe('/en/me')
    expect(safeNextPath('/me?tab=data')).toBe('/me?tab=data')
  })
  it.each(['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)', '/ok\r\nSet-Cookie: x=1', '', 'me'])('rejects %j', (v) => {
    expect(safeNextPath(v)).toBe('/me')
  })
  it('falls back when missing', () => expect(safeNextPath(null)).toBe('/me'))
})

describe('cookie hardening', () => {
  it('forces HttpOnly, Lax, site-wide and Secure in production', () => {
    expect(hardenCookie({ httpOnly: false, sameSite: 'none', path: '/x', maxAge: 5 }, true)).toEqual({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 5, secure: true })
    expect(hardenCookie(undefined, false).secure).toBe(false)
  })
})

describe('mapSendError', () => {
  it('maps provider limits to RATE_LIMITED and bad addresses to VALIDATION', () => {
    expect(mapSendError({ status: 429 }).code).toBe('RATE_LIMITED')
    expect(mapSendError({ code: 'over_email_send_rate_limit' }).code).toBe('RATE_LIMITED')
    expect(mapSendError({ code: 'email_address_invalid' }).code).toBe('VALIDATION')
    expect(mapSendError({ status: 500 }).code).toBe('INTERNAL')
  })
})

describe('POST /api/v1/me/sign-in', () => {
  it('sends one email, lower-cases the address and never reveals account existence', async () => {
    const res = await signInPOST(post('/api/v1/me/sign-in', { email: '  Student@Example.COM ' }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(state.signInCalls).toHaveLength(1)
    expect(state.signInCalls[0]).toMatchObject({ email: 'student@example.com', options: { shouldCreateUser: true, emailRedirectTo: 'https://payung.example/api/v1/me/confirm' } })
  })
  it('rate-limits by hashed address without storing the address', async () => {
    await signInPOST(post('/api/v1/me/sign-in', { email: 'student@example.com' }))
    const key = state.rateKeys.find((k) => k.startsWith('me.sign-in:e:'))
    expect(key).toBeDefined()
    expect(key).not.toContain('student')
  })
  it('returns 429 when the per-address limit is hit', async () => {
    state.rateAllowed = false
    const res = await signInPOST(post('/api/v1/me/sign-in', { email: 'student@example.com' }))
    expect(res.status).toBe(429)
    expect(state.signInCalls).toHaveLength(0)
  })
  it('maps a provider 429 to RATE_LIMITED', async () => {
    state.sendError = { status: 429, code: 'over_email_send_rate_limit' }
    expect((await signInPOST(post('/api/v1/me/sign-in', { email: 'student@example.com' }))).status).toBe(429)
  })
  it('rejects a foreign origin, a bad email and unknown keys', async () => {
    expect((await signInPOST(post('/api/v1/me/sign-in', { email: 'a@b.co' }, { origin: 'https://evil.example', 'content-type': 'application/json' }))).status).toBe(403)
    expect((await signInPOST(post('/api/v1/me/sign-in', { email: 'not-an-email' }))).status).toBe(400)
    expect((await signInPOST(post('/api/v1/me/sign-in', { email: 'a@b.co', role: 'admin' }))).status).toBe(400)
    expect(state.signInCalls).toHaveLength(0)
  })
})

describe('POST /api/v1/me/verify', () => {
  it('signs in with a valid code and writes hardened cookies', async () => {
    const res = await verifyPOST(post('/api/v1/me/verify', { email: 'A@Example.test', code: '123456' }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, user: { id: 'u-1', email: 'a@example.test' } })
    expect(state.verifyCalls[0]).toEqual({ email: 'a@example.test', token: '123456', type: 'email' })
    const cookie = state.jar.get('sb-ref-auth-token')
    expect(cookie?.options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/' })
  })
  it('returns 401 for a wrong or expired code and sets no cookie', async () => {
    state.verifyError = { message: 'Token has expired or is invalid' }
    const res = await verifyPOST(post('/api/v1/me/verify', { email: 'a@example.test', code: '000000' }))
    expect(res.status).toBe(401)
    expect(state.jar.size).toBe(0)
  })
  it('limits attempts per address', async () => {
    state.rateAllowed = false
    expect((await verifyPOST(post('/api/v1/me/verify', { email: 'a@example.test', code: '123456' }))).status).toBe(429)
    expect(state.verifyCalls).toHaveLength(0)
  })
  it('refuses a disabled account and revokes the session', async () => {
    state.disabled = true
    const res = await verifyPOST(post('/api/v1/me/verify', { email: 'a@example.test', code: '123456' }))
    expect(res.status).toBe(403)
    expect(state.signOutCalls).toBe(1)
  })
  it.each(['12345', 'abcdef', '123 456 789 0123', ''])('rejects malformed code %j', async (code) => {
    expect((await verifyPOST(post('/api/v1/me/verify', { email: 'a@example.test', code }))).status).toBe(400)
  })
})

describe('GET /api/v1/me/confirm', () => {
  const get = (qs: string) => new Request(`https://payung.example/api/v1/me/confirm?${qs}`)
  it('signs in and redirects to a safe next path', async () => {
    const res = await confirmGET(get('token_hash=abc123&type=email&next=/en/me'))
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('https://payung.example/en/me')
    expect(res.headers.get('referrer-policy')).toBe('no-referrer')
    expect(state.jar.has('sb-ref-auth-token')).toBe(true)
  })
  it('ignores an open-redirect next parameter', async () => {
    const res = await confirmGET(get('token_hash=abc123&type=email&next=//evil.example'))
    expect(res.headers.get('location')).toBe('https://payung.example/home')
  })
  it('sends failures back to sign-in without a session', async () => {
    state.verifyError = { message: 'expired' }
    const bad = await confirmGET(get('token_hash=abc123&type=email'))
    expect(bad.headers.get('location')).toBe('https://payung.example/sign-in?mode=signin&error=link')
    expect(state.jar.size).toBe(0)
    const wrongType = await confirmGET(get('token_hash=abc123&type=recovery'))
    expect(wrongType.headers.get('location')).toBe('https://payung.example/sign-in?mode=signin&error=link')
    // No token_hash: Supabase's standard link put the tokens in the fragment, so the callback page finishes it.
    const fragment = await confirmGET(get('type=email'))
    expect(fragment.headers.get('location')).toBe('https://payung.example/en/auth/callback')
  })
})

describe('POST /api/v1/me/sign-out', () => {
  it('revokes the session and clears every sb- cookie', async () => {
    state.jar.set('sb-ref-auth-token', { value: 'tok', options: {} })
    state.jar.set('sb-ref-auth-token.1', { value: 'tok2', options: {} })
    state.jar.set('theme', { value: 'dark', options: {} })
    const res = await signOutPOST(post('/api/v1/me/sign-out'))
    expect(res.status).toBe(200)
    expect(state.signOutCalls).toBe(1)
    expect(state.jar.get('sb-ref-auth-token')).toMatchObject({ value: '', options: { maxAge: 0, httpOnly: true } })
    expect(state.jar.get('sb-ref-auth-token.1')?.value).toBe('')
    expect(state.jar.get('theme')?.value).toBe('dark')
  })
  it('rejects a foreign origin', async () => {
    expect((await signOutPOST(post('/api/v1/me/sign-out', undefined, { origin: 'https://evil.example' }))).status).toBe(403)
  })
})
