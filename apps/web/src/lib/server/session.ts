// Author: Nahid Hasan Rayan (NHR)
// Student session handling on top of Supabase Auth: email code or link sign-in, cookie
// sessions, sign-out. The browser holds no Supabase key and cannot read the session
// cookies (HttpOnly). Every function here is called from a route that already ran the
// origin, rate-limit and validation pipeline in http.ts.
import { createHash } from 'node:crypto'
import { cookies } from 'next/headers'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { env } from './env'
import { ApiError } from './errors'
import { sql } from './sql'

export type CookieToSet = { name: string; value: string; options?: Record<string, unknown> }

export const normaliseEmail = (email: string): string => email.trim().toLowerCase()

/** A hashed, salted key so the rate-limit table never holds an email address. */
export const emailKey = (email: string): string =>
  createHash('sha256').update(normaliseEmail(email) + env().RATE_LIMIT_SALT).digest('hex').slice(0, 32)

/** Same-site relative paths only. Blocks //host, /\host, schemes and control characters (open redirect). */
export function safeNextPath(raw: string | null | undefined, fallback = '/me'): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return fallback
  if (/[\u0000-\u001f\u007f]/.test(raw)) return fallback
  try {
    const u = new URL(raw, 'https://same-site.invalid')
    return u.origin === 'https://same-site.invalid' ? u.pathname + u.search : fallback
  } catch { return fallback }
}

/** Session cookies are always HttpOnly, SameSite=Lax, site-wide, and Secure in production. */
export function hardenCookie(options: Record<string, unknown> | undefined, production: boolean) {
  return { ...(options ?? {}), path: '/', httpOnly: true, sameSite: 'lax' as const, secure: production }
}

/** Writes auth cookies onto the response of the current request. A no-op outside a request (tests, static render). */
export async function persistCookies(list: CookieToSet[]): Promise<void> {
  try {
    const store = await cookies()
    const production = process.env.NODE_ENV === 'production'
    for (const c of list) store.set(c.name, c.value, hardenCookie(c.options, production) as never)
  } catch { /* not in a request scope */ }
}

/** A Supabase client bound to the request cookies. Refreshed or new sessions are written back as cookies. */
export async function sessionClient() {
  const e = env()
  const store = await cookies()
  return createServerClient(e.SUPABASE_URL, e.SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll().map(({ name, value }) => ({ name, value })),
      setAll: (list) => persistCookies(list as CookieToSet[]),
    },
  })
}

export async function limitKey(key: string, max: number, windowSec: number): Promise<void> {
  const [row] = await sql()<{ ok: boolean }[]>`select private.rate_limit_check(${key}, ${max}, ${windowSec}) as ok`
  if (!row?.ok) throw new ApiError('RATE_LIMITED', 'Too many attempts. Try again shortly.', undefined, { 'retry-after': String(windowSec) })
}

export function mapSendError(err: { status?: number; code?: string }): ApiError {
  if (err.status === 429 || err.code === 'over_email_send_rate_limit' || err.code === 'over_request_rate_limit') {
    return new ApiError('RATE_LIMITED', 'Too many emails requested. Try again in a few minutes.', undefined, { 'retry-after': '600' })
  }
  if (err.code === 'email_address_invalid') return new ApiError('VALIDATION', 'That email address cannot be used.')
  console.error(JSON.stringify({ level: 'error', route: 'me.sign-in', msg: 'supabase send failed', status: err.status ?? null, code: err.code ?? null }))
  return new ApiError('INTERNAL', 'Could not send the sign-in email. Try again shortly.')
}

/** Sends one email carrying both a one-time code and a confirm link. Same outcome for new and existing addresses. */
export async function requestSignIn(email: string): Promise<void> {
  const e = env()
  await limitKey(`me.sign-in:e:${emailKey(email)}`, 3, 600)
  const client = createClient(e.SUPABASE_URL, e.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { error } = await client.auth.signInWithOtp({
    email: normaliseEmail(email),
    options: { shouldCreateUser: true, emailRedirectTo: `${e.SITE_URL.replace(/\/$/, '')}/api/v1/me/confirm` },
  })
  if (error) throw mapSendError(error)
}

async function assertActive(userId: string, client: { auth: { signOut: (o: { scope: 'local' }) => Promise<unknown> } }): Promise<void> {
  const [row] = await sql()<{ disabled: boolean }[]>`select disabled from public.profiles where id = ${userId}`
  if (row?.disabled) {
    await client.auth.signOut({ scope: 'local' })
    throw new ApiError('FORBIDDEN', 'This account is disabled.')
  }
}

const BAD_CODE = 'That code is not valid or has expired.'

/** Exchanges the emailed code for a session cookie. Five tries per address per ten minutes. */
export async function verifyCode(email: string, code: string): Promise<{ id: string; email: string }> {
  await limitKey(`me.verify:e:${emailKey(email)}`, 5, 600)
  const client = await sessionClient()
  const { data, error } = await client.auth.verifyOtp({ email: normaliseEmail(email), token: code, type: 'email' })
  if (error || !data.user || !data.session) throw new ApiError('UNAUTHENTICATED', BAD_CODE)
  await assertActive(data.user.id, client)
  return { id: data.user.id, email: data.user.email ?? normaliseEmail(email) }
}

export const CONFIRM_TYPES = ['email', 'magiclink', 'signup'] as const
export type ConfirmType = (typeof CONFIRM_TYPES)[number]
export const isConfirmType = (v: string | null): v is ConfirmType => CONFIRM_TYPES.includes(v as ConfirmType)

/** Exchanges the emailed link token for a session cookie. Works on any device because it is not PKCE bound. */
export async function confirmLink(tokenHash: string, type: ConfirmType): Promise<void> {
  const client = await sessionClient()
  const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type })
  if (error || !data.user || !data.session) throw new ApiError('UNAUTHENTICATED', BAD_CODE)
  await assertActive(data.user.id, client)
}

/** Revokes this session on the auth server and clears every auth cookie, even when the session already expired. */
export async function endSession(): Promise<void> {
  const client = await sessionClient()
  try { await client.auth.signOut({ scope: 'local' }) } catch { /* cookies are cleared below regardless */ }
  try {
    const store = await cookies()
    const production = process.env.NODE_ENV === 'production'
    for (const { name } of store.getAll()) {
      if (name.startsWith('sb-')) store.set(name, '', hardenCookie({ maxAge: 0 }, production) as never)
    }
  } catch { /* not in a request scope */ }
}
