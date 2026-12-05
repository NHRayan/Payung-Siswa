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
import { mailChannel, sendMail } from './mailer'
import { renderSignInEmail } from './templates/signInEmail'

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

const WAITS: [number, string][] = [[60, '1 minute'], [300, '5 minutes'], [600, '10 minutes'], [3600, '1 hour']]

/**
 * Escalating limit for one address: each tier allows a few tries in its window. The first tier that is
 * full decides the wait, so repeat attempts move from 1 minute to 5, 10 and then 60 minutes.
 */
export async function backoff(key: string, allowed: [number, number, number, number]): Promise<void> {
  let blocked = -1
  for (let i = 0; i < WAITS.length; i++) {
    const [row] = await sql()<{ ok: boolean }[]>`select private.rate_limit_check(${`${key}:t${i}`}, ${allowed[i]!}, ${WAITS[i]![0]}) as ok`
    if (!row?.ok) blocked = i
  }
  if (blocked >= 0) {
    const [sec, label] = WAITS[blocked]!
    throw new ApiError('RATE_LIMITED', `Too many tries. Please wait ${label}, then try again.`, undefined, { 'retry-after': String(sec) })
  }
}

export async function limitKey(key: string, max: number, windowSec: number): Promise<void> {
  const [row] = await sql()<{ ok: boolean }[]>`select private.rate_limit_check(${key}, ${max}, ${windowSec}) as ok`
  if (!row?.ok) throw new ApiError('RATE_LIMITED', 'Too many attempts. Try again shortly.', undefined, { 'retry-after': String(windowSec) })
}

export function mapSendError(err: { status?: number; code?: string }): ApiError {
  if (err.code === 'over_email_send_rate_limit') {
    return new ApiError('RATE_LIMITED', 'The email limit for this hour is reached. Please wait 1 hour, then try again.', undefined, { 'retry-after': '3600' })
  }
  if (err.status === 429 || err.code === 'over_request_rate_limit') {
    return new ApiError('RATE_LIMITED', 'Too many tries. Please wait 5 minutes, then try again.', undefined, { 'retry-after': '300' })
  }
  if (err.code === 'email_address_invalid') return new ApiError('VALIDATION', 'That email address cannot be used.')
  console.error(JSON.stringify({ level: 'error', route: 'me.sign-in', msg: 'supabase send failed', status: err.status ?? null, code: err.code ?? null }))
  return new ApiError('INTERNAL', 'Could not send the sign-in email. Try again shortly.')
}

type AdminAuth = {
  generateLink: (p: { type: 'magiclink'; email: string }) => Promise<{
    data: { properties?: { email_otp?: string; hashed_token?: string; verification_type?: string } | null } | null
    error: { status?: number; code?: string; message?: string } | null
  }>
  createUser: (p: { email: string; email_confirm: boolean }) => Promise<{ error: { status?: number; code?: string; message?: string } | null }>
}

function adminAuth(): AdminAuth {
  const e = env()
  return createClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }).auth.admin as unknown as AdminAuth
}

const isMissingUser = (err: { status?: number; code?: string; message?: string }) =>
  err.code === 'user_not_found' || err.status === 404 || /not found/i.test(err.message ?? '')

/**
 * Creates the code and link with the admin API (which sends nothing) and delivers them through
 * Payung's own mailer. New addresses get an account first; owning the inbox is still proven,
 * because no session exists until the code or link from this email is used.
 */
export async function sendOwnSignInEmail(email: string, auth: AdminAuth = adminAuth(), send = sendMail): Promise<void> {
  const address = normaliseEmail(email)
  let res = await auth.generateLink({ type: 'magiclink', email: address })
  if (res.error && isMissingUser(res.error)) {
    const created = await auth.createUser({ email: address, email_confirm: true })
    if (created.error && created.error.code !== 'email_exists' && created.error.status !== 422) throw mapSendError(created.error)
    res = await auth.generateLink({ type: 'magiclink', email: address })
  }
  if (res.error) throw mapSendError(res.error)
  const props = res.data?.properties
  if (!props?.email_otp || !props.hashed_token) throw new ApiError('INTERNAL', 'Could not send the sign-in email. Try again shortly.')
  const site = env().SITE_URL.replace(/\/$/, '')
  const type = props.verification_type === 'signup' ? 'signup' : 'magiclink'
  const link = `${site}/api/v1/me/confirm?token_hash=${encodeURIComponent(props.hashed_token)}&type=${type}`
  const mail = renderSignInEmail({ code: props.email_otp, link, minutes: 60 })
  try {
    await send({ to: address, ...mail })
  } catch (err) {
    console.error(JSON.stringify({ level: 'error', route: 'me.sign-in', msg: 'mailer send failed', error: err instanceof Error ? err.message.slice(0, 120) : 'unknown' }))
    throw new ApiError('INTERNAL', 'Could not send the sign-in email. Try again shortly.')
  }
}

/**
 * Sends one email carrying both a one-time code and a confirm link. Same outcome for new and
 * existing addresses. With SMTP or Brevo configured, Payung sends it itself; otherwise Supabase's
 * own mailer and templates are used.
 */
export async function requestSignIn(email: string): Promise<void> {
  const e = env()
  await limitKey(`me.sign-in:e:${emailKey(email)}`, 3, 600)
  if (mailChannel() !== 'none') return sendOwnSignInEmail(email)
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

/**
 * Supabase's standard email link ({{ .ConfirmationURL }}) signs in on Supabase's side and returns the
 * tokens in the URL fragment, which only the browser can read. The callback page posts them here;
 * setSession checks them with the auth server before any cookie is written.
 */
export async function adoptSession(accessToken: string, refreshToken: string): Promise<void> {
  const client = await sessionClient()
  const { data, error } = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
  if (error || !data.user || !data.session) throw new ApiError('UNAUTHENTICATED', BAD_CODE)
  await assertActive(data.user.id, client)
}

// ---------------------------------------------------------------------------
// Password accounts. With "Confirm email" off in Supabase, sign-up returns a session at once and
// no email is needed. With it on, the student confirms through Supabase's standard link.

export const TERMS_VERSION = '2026-12-05'
const BAD_LOGIN = 'Email or password is not right.'

export interface SignUpInput { name: string; email: string; matric: string; password: string }

export async function signUpWithPassword(input: SignUpInput): Promise<{ signedIn: boolean }> {
  const e = env()
  await backoff(`me.sign-up:e:${emailKey(input.email)}`, [3, 5, 7, 10])
  const client = await sessionClient()
  const { data, error } = await client.auth.signUp({
    email: normaliseEmail(input.email),
    password: input.password,
    options: {
      emailRedirectTo: `${e.SITE_URL.replace(/\/$/, '')}/api/v1/me/confirm`,
      data: { display_name: input.name.trim(), matric_no: input.matric.trim().toUpperCase(), terms_version: TERMS_VERSION, terms_accepted_at: new Date().toISOString() },
    },
  })
  if (error) {
    if (error.code === 'user_already_exists' || error.code === 'email_exists') throw new ApiError('CONFLICT', 'An account with this email already exists. Sign in instead.')
    if (error.code === 'weak_password') throw new ApiError('VALIDATION', 'Choose a stronger password: at least 8 characters with letters and numbers.')
    throw mapSendError(error)
  }
  // Supabase hides existing addresses by returning a user with no identities.
  if (data.user && data.user.identities?.length === 0) throw new ApiError('CONFLICT', 'An account with this email already exists. Sign in instead.')
  return { signedIn: Boolean(data.session) }
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  await backoff(`me.password:e:${emailKey(email)}`, [5, 8, 10, 15])
  const client = await sessionClient()
  const { data, error } = await client.auth.signInWithPassword({ email: normaliseEmail(email), password })
  if (error?.code === 'email_not_confirmed') throw new ApiError('FORBIDDEN', 'Confirm your email first: open the link we sent when you created the account.')
  if (error || !data.user || !data.session) throw new ApiError('UNAUTHENTICATED', BAD_LOGIN)
  await assertActive(data.user.id, client)
}

/** Same response whether or not the address has an account. */
export async function requestPasswordReset(email: string): Promise<void> {
  const e = env()
  await backoff(`me.reset:e:${emailKey(email)}`, [1, 2, 3, 5])
  const client = createClient(e.SUPABASE_URL, e.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { error } = await client.auth.resetPasswordForEmail(normaliseEmail(email), { redirectTo: `${e.SITE_URL.replace(/\/$/, '')}/en/auth/callback` })
  if (error && (error.status === 429 || error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit')) throw mapSendError(error)
  if (error) console.error(JSON.stringify({ level: 'error', route: 'me.password-reset', msg: 'reset send failed', code: error.code ?? null }))
}

export async function changePassword(password: string): Promise<void> {
  const client = await sessionClient()
  const { error } = await client.auth.updateUser({ password })
  if (error?.code === 'same_password') throw new ApiError('VALIDATION', 'Choose a password you have not used here before.')
  if (error?.code === 'weak_password') throw new ApiError('VALIDATION', 'Choose a stronger password: at least 8 characters with letters and numbers.')
  if (error) throw new ApiError('UNAUTHENTICATED', 'Your reset link has expired. Ask for a new one.')
}

// ---------------------------------------------------------------------------
// Staff second factor (TOTP authenticator). Staff and admin APIs require aal2.

export async function staffMembership(userId: string): Promise<{ roles: string[]; isAdmin: boolean }> {
  const [roles, admin] = await Promise.all([
    sql()<{ role: string }[]>`select role from public.staff_roles where user_id = ${userId} and status = 'active'`,
    sql()`select 1 from public.admins where user_id = ${userId}`,
  ])
  return { roles: roles.map((r) => r.role), isAdmin: admin.length > 0 }
}

export async function mfaStatus(userId: string) {
  const member = await staffMembership(userId)
  if (member.roles.length === 0 && !member.isAdmin) throw new ApiError('FORBIDDEN', 'This account does not have staff access. Ask an admin to add you.')
  const client = await sessionClient()
  const [{ data: aal }, { data: factors }] = await Promise.all([client.auth.mfa.getAuthenticatorAssuranceLevel(), client.auth.mfa.listFactors()])
  const verified = (factors?.totp ?? []).filter((f) => f.status === 'verified').map((f) => f.id)
  return { userId, ...member, level: aal?.currentLevel ?? 'aal1', factorId: verified[0] ?? null }
}

export async function mfaEnroll(userId: string) {
  const status = await mfaStatus(userId)
  if (status.factorId) throw new ApiError('CONFLICT', 'An authenticator is already set up. Enter its code.')
  const client = await sessionClient()
  const { data: factors } = await client.auth.mfa.listFactors()
  for (const f of factors?.all ?? []) if (f.status !== 'verified') await client.auth.mfa.unenroll({ factorId: f.id })
  const { data, error } = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Payung ${Date.now()}` })
  if (error || !data) throw new ApiError('INTERNAL', 'Could not start authenticator setup. Try again.')
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret }
}

export async function mfaVerify(userId: string, factorId: string, code: string): Promise<void> {
  await limitKey(`staff.mfa:u:${userId}`, 8, 600)
  await mfaStatus(userId)
  const client = await sessionClient()
  const { error } = await client.auth.mfa.challengeAndVerify({ factorId, code })
  if (error) throw new ApiError('UNAUTHENTICATED', 'That code did not work. Check the time on your phone and try the newest code.')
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
