// Author: Nahid Hasan Rayan (NHR)
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { env } from './env'
import { ApiError } from './errors'
import { sql } from './sql'
import { persistCookies, type CookieToSet } from './session'

export interface AuthedUser {
  id: string
  email: string | null
  aal: string
  amr: Array<{ method?: string; timestamp?: number }>
}

export function decodeClaims(jwt: string): Record<string, unknown> {
  try {
    const part = jwt.split('.')[1]
    return part ? (JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<string, unknown>) : {}
  } catch { return {} }
}

/** Seconds since the last TOTP verification, or null when the session has none. Verify the amr shape against current Supabase docs. */
export function totpAgeSeconds(amr: AuthedUser['amr'], nowSec: number): number | null {
  const stamps = amr.filter((a) => a.method === 'totp' && typeof a.timestamp === 'number').map((a) => a.timestamp as number)
  return stamps.length ? nowSec - Math.max(...stamps) : null
}

function parseCookies(header: string | null): { name: string; value: string }[] {
  if (!header) return []
  return header.split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
    const i = p.indexOf('=')
    return { name: p.slice(0, i), value: decodeURIComponent(p.slice(i + 1)) }
  })
}

/** Verifies the session with the auth server. Accepts a Bearer token or the Supabase auth cookies. */
export async function getUser(req: Request): Promise<AuthedUser | null> {
  const e = env()
  const bearer = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  let token = bearer
  if (!token) {
    const cookies = parseCookies(req.headers.get('cookie'))
    if (!cookies.some((c) => c.name.startsWith('sb-'))) return null
    const ssr = createServerClient(e.SUPABASE_URL, e.SUPABASE_ANON_KEY, { cookies: { getAll: () => cookies, setAll: (list) => persistCookies(list as CookieToSet[]) } })
    token = (await ssr.auth.getSession()).data.session?.access_token
    if (!token) return null
  }
  const client = createClient(e.SUPABASE_URL, e.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await client.auth.getUser(token)
  if (error || !data.user) return null
  const claims = decodeClaims(token)
  return {
    id: data.user.id,
    email: data.user.email ?? null,
    aal: typeof claims.aal === 'string' ? claims.aal : 'aal1',
    amr: Array.isArray(claims.amr) ? (claims.amr as AuthedUser['amr']) : [],
  }
}

export async function requireAdmin(user: AuthedUser | null): Promise<AuthedUser> {
  if (!user) throw new ApiError('UNAUTHENTICATED', 'Sign in required.')
  const rows = await sql()`select 1 from public.admins a
    join public.profiles p on p.id = a.user_id
    where a.user_id = ${user.id} and not p.disabled`
  if (rows.length === 0) throw new ApiError('FORBIDDEN', 'Not allowed.')
  if (user.aal !== 'aal2') throw new ApiError('MFA_REQUIRED', 'A second factor is required.')
  return user
}

/** Destructive admin actions need a TOTP check no older than 10 minutes. */
export function requireRecentTotp(user: AuthedUser, nowSec: number = Math.floor(Date.now() / 1000)): void {
  const age = totpAgeSeconds(user.amr, nowSec)
  if (age === null || age > 600) throw new ApiError('MFA_REQUIRED', 'Confirm with your authenticator app again.')
}

export interface StaffContext { user: AuthedUser; isAdmin: boolean; roles: Array<{ role: 'utm_staff' | 'iss'; officeId: string | null }> }

/** Live check on every call, so a revoked role stops working at once. Staff and admin both need a second factor. */
export async function requireStaff(user: AuthedUser | null): Promise<StaffContext> {
  if (!user) throw new ApiError('UNAUTHENTICATED', 'Sign in required.')
  const [roles, admin] = await Promise.all([
    sql()<{ role: 'utm_staff' | 'iss'; office_id: string | null }[]>`select s.role, s.office_id
      from public.staff_roles s join public.profiles p on p.id = s.user_id
      where s.user_id = ${user.id} and s.status = 'active' and not p.disabled`,
    sql()`select 1 from public.admins a join public.profiles p on p.id = a.user_id
      where a.user_id = ${user.id} and not p.disabled`,
  ])
  if (roles.length === 0 && admin.length === 0) throw new ApiError('FORBIDDEN', 'Not allowed.')
  if (user.aal !== 'aal2') throw new ApiError('MFA_REQUIRED', 'A second factor is required.')
  return { user, isAdmin: admin.length > 0, roles: roles.map((r) => ({ role: r.role, officeId: r.office_id })) }
}
