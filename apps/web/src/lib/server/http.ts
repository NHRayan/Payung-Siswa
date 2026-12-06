// Author: Nahid Hasan Rayan (NHR)
import { touchActivity } from './people'
import { clientOf, isBlocked, record } from './security'
import { createHash, randomUUID } from 'node:crypto'
import { after } from 'next/server'
import type { z } from 'zod'
import { HTTP_STATUS, type ErrorCode } from '@payung/contract'
import { env } from './env'
import { sql } from './sql'
import { ApiError, reportError } from './errors'
import { getSettings } from './settings'
import { getUser, type AuthedUser } from './auth'

export interface Ctx<B> { req: Request; requestId: string; body: B; user: AuthedUser | null; ipHash: string; url: URL }
export interface RouteOpts {
  name: string
  body?: z.ZodType
  maxBytes?: number
  auth?: 'none' | 'optional' | 'user' | 'admin'
  rate: { scope: string; max: number; windowSec: number; by?: 'ip' | 'user' }
  stateChanging?: boolean
}

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')
export const hashIp = (ip: string) => sha256(ip + env().RATE_LIMIT_SALT).slice(0, 32)
export const clientIp = (req: Request) => req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown'

export function allowedOrigins(): Set<string> {
  const e = env()
  // This deployment's own Vercel hostnames are always allowed, so preview builds can submit forms.
  const own = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL].filter(Boolean).map((h) => `https://${h}`)
  const list = [e.SITE_URL, ...e.ALLOWED_ORIGINS.split(','), ...own].map((s) => s.trim()).filter(Boolean)
  return new Set(list.map((u) => { try { return new URL(u).origin } catch { return u } }))
}
/** A browser write must come from an allowed origin. Non-browser callers must present a Bearer token. */
export function originAllowed(origin: string | null, hasBearer: boolean, allowed: Set<string>, selfOrigin?: string | null): boolean {
  if (!origin) return hasBearer
  return allowed.has(origin) || (Boolean(selfOrigin) && origin === selfOrigin)
}

/** The origin this request was sent to (any Vercel alias or custom domain of this deployment). Same-origin writes are always allowed. */
export function requestOrigin(req: Request): string | null {
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  if (!host || !/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return null
  const proto = req.headers.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto.split(',')[0]!.trim()}://${host}`
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } })
}
export function errorResponse(code: ErrorCode, message: string, requestId: string, details?: unknown, headers: Record<string, string> = {}): Response {
  return json({ error: { code, message, requestId, ...(details === undefined ? {} : { details }) } }, HTTP_STATUS[code], { ...headers, 'x-request-id': requestId })
}

/** ETag plus short public caching. Returns 304 when the client already has the body. */
export function cachedJson(req: Request, data: unknown, requestId: string): Response {
  const body = JSON.stringify(data)
  const etag = `"${createHash('sha1').update(body).digest('hex').slice(0, 20)}"`
  const headers = { etag, 'cache-control': 'public, max-age=60, stale-while-revalidate=600', 'x-request-id': requestId }
  if (req.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers })
  return new Response(body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', ...headers } })
}

async function readBody(req: Request, maxBytes: number): Promise<unknown> {
  const len = Number(req.headers.get('content-length') ?? 0)
  if (len > maxBytes) throw new ApiError('PAYLOAD_TOO_LARGE', 'Request body is too large.')
  const text = await req.text()
  if (Buffer.byteLength(text) > maxBytes) throw new ApiError('PAYLOAD_TOO_LARGE', 'Request body is too large.')
  try { return JSON.parse(text) } catch { throw new ApiError('VALIDATION', 'Body must be valid JSON.') }
}

async function limit(key: string, max: number, windowSec: number) {
  const [row] = await sql()<{ ok: boolean }[]>`select private.rate_limit_check(${key}, ${max}, ${windowSec}) as ok`
  if (!row?.ok) throw new ApiError('RATE_LIMITED', `Too many tries. Please wait ${windowSec >= 3600 ? '1 hour' : `${Math.ceil(windowSec / 60)} minute${windowSec > 60 ? 's' : ''}`}, then try again.`, undefined, { 'retry-after': String(windowSec) })
}

type Handler<B> = (ctx: Ctx<B>) => Promise<Response | unknown>

const noted = new Map<string, number>()
/** At most one security note per key per window, so a flood of requests is one row, not thousands. */
function shouldNote(key: string, windowMs: number, nowMs = Date.now()): boolean {
  if (nowMs - (noted.get(key) ?? 0) < windowMs) return false
  noted.set(key, nowMs)
  if (noted.size > 5000) noted.clear()
  return true
}

/** Every handler goes through here: origin, rate limit, auth, maintenance, zod, A6 error shape, error reporting, metrics. */
export function route<B = undefined>(opts: RouteOpts, handler: Handler<B>) {
  return async (req: Request): Promise<Response> => {
    const requestId = `req_${randomUUID().replace(/-/g, '').slice(0, 16)}`
    const started = performance.now()
    let status = 500
    try {
      const hasBearer = /^Bearer\s+\S+/i.test(req.headers.get('authorization') ?? '')
      if (opts.stateChanging && !originAllowed(req.headers.get('origin'), hasBearer, allowedOrigins(), requestOrigin(req))) throw new ApiError('BAD_ORIGIN', 'Origin not allowed.')
      const ip = clientIp(req)
      const ipHash = hashIp(ip)
      // Addresses blocked for attacking Payung get nothing, and their return is noted.
      // A signed-in admin can always reach the Security page to unblock (those routes still require admin).
      if (!opts.name.startsWith('admin.security') && opts.name !== 'staff.mfa.status' && await isBlocked(sql(), ip)) {
        if (shouldNote(`blocked:${ip}`, 60_000)) { const c = clientOf(req); try { after(() => record(sql(), { kind: 'blocked_hit', severity: 'medium', client: c, path: new URL(req.url).pathname })) } catch { /* outside a request */ } }
        throw new ApiError('FORBIDDEN', 'Access from your network is blocked. If you think this is a mistake, contact the Payung admin.')
      }
      try {
        await limit(`${opts.rate.scope}:${ipHash}`, opts.rate.max, opts.rate.windowSec)
      } catch (e) {
        if (shouldNote(`rl:${opts.rate.scope}:${ip}`, 10 * 60_000)) { const c = clientOf(req); try { after(() => record(sql(), { kind: 'rate_limited', severity: opts.rate.scope.includes('sign') || opts.rate.scope.includes('password') ? 'medium' : 'low', client: c, path: opts.name })) } catch { /* outside a request */ } }
        throw e
      }
      const user = opts.auth && opts.auth !== 'none' ? await getUser(req) : null
      if ((opts.auth === 'user' || opts.auth === 'admin') && !user) throw new ApiError('UNAUTHENTICATED', 'Sign in required.')
      if (user && opts.rate.by === 'user') await limit(`${opts.rate.scope}:u:${user.id}`, opts.rate.max, opts.rate.windowSec)
      // Who was active, and when: at most one small write per person every few minutes.
      if (user) { const id = user.id; try { after(() => touchActivity(sql(), id)) } catch { /* outside a request: skip */ } }
      if (opts.stateChanging && opts.auth !== 'admin' && (await getSettings()).maintenance) throw new ApiError('MAINTENANCE', 'The service is in maintenance. Reading still works.')
      let body: unknown
      // A body schema on a GET route would be a mistake (GETs carry no body);
      // parsing only non-GET methods keeps requests off the text() await.
      if (opts.body && req.method !== 'GET') {
        const parsed = opts.body.safeParse(await readBody(req, opts.maxBytes ?? 16_384))
        if (!parsed.success) throw new ApiError('VALIDATION', 'Request is not valid.', parsed.error.issues.map((i) => ({ path: i.path, message: i.message })))
        body = parsed.data
      }
      const out = await handler({ req, requestId, body: body as B, user, ipHash, url: new URL(req.url) })
      const res = out instanceof Response ? out : json(out)
      res.headers.set('x-request-id', requestId)
      status = res.status
      return res
    } catch (e) {
      if (e instanceof ApiError) { status = HTTP_STATUS[e.code]; return errorResponse(e.code, e.message, requestId, e.details, e.headers) }
      const err = e instanceof Error ? e : new Error(String(e))
      console.error(JSON.stringify({ level: 'error', route: opts.name, requestId, msg: err.message }))
      after(() => reportError({ source: 'server', route: opts.name, message: err.message, stack: err.stack, requestId }))
      status = 500
      return errorResponse('INTERNAL', 'Something went wrong.', requestId)
    } finally {
      const ms = Math.round(performance.now() - started)
      if (status >= 400 || ms > 1000 || Math.random() < 0.2) {
        after(async () => { try { await sql()`insert into public.api_metrics (route, method, status, ms) values (${opts.name}, ${req.method}, ${status}, ${ms})` } catch { /* metrics are best effort */ } })
      }
    }
  }
}
