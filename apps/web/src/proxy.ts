// Author: Nahid Hasan Rayan (NHR)
// Per-request CSP nonce for pages plus locale routing. API routes carry their own strict CSP from next.config.ts.
import { NextResponse, type NextRequest } from 'next/server'
import createMiddleware from 'next-intl/middleware'
import { routing } from '@/i18n/routing'
import { HONEYPOT } from '@/lib/honeypot'

const intl = createMiddleware(routing)

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  // Scanners probing for admin panels and secrets are quietly logged by the honeypot.
  if (HONEYPOT.test(pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = '/api/v1/hp'
    url.search = ''
    const headers = new Headers(request.headers)
    headers.set('x-payung-probe', pathname.slice(0, 200))
    return NextResponse.rewrite(url, { request: { headers } })
  }
  // API, admin and the staff workspace are not localized; everything else resolves a locale.
  if (pathname.startsWith('/api') || pathname.startsWith('/admin') || pathname.startsWith('/staff')) {
    return security(request)
  }
  // Let next-intl resolve the locale (URL prefix, then cookie), then layer the CSP.
  const gate = requireAccount(request)
  if (gate) return gate
  const intlResponse = intl(request)
  if (intlResponse) {
    const csp = cspFor(process.env.NODE_ENV !== 'production')
    intlResponse.headers.set('Content-Security-Policy', csp)
    return intlResponse
  }
  return security(request)
}

// Account first: every student page needs a session. Only the landing page, the account flow and the
// legal pages are open. The cookie check only routes people; every API still verifies the session itself.
const PUBLIC_PATHS = new Set(['', '/', '/sign-in', '/me/sign-in', '/auth/callback'])
const LOCALE_PATH = /^\/(en|ms|zh-Hans|ar)(\/.*)?$/

function requireAccount(request: NextRequest): NextResponse | null {
  // Local development runs on mock data without Supabase sessions.
  if (process.env.NODE_ENV !== 'production') return null
  const m = LOCALE_PATH.exec(request.nextUrl.pathname)
  if (!m) return null
  const rest = (m[2] ?? '').replace(/\/$/, '')
  if (PUBLIC_PATHS.has(rest)) return null
  const hasSession = request.cookies.getAll().some((c) => c.name.startsWith('sb-') && c.name.includes('auth-token'))
  if (hasSession) return null
  const url = request.nextUrl.clone()
  url.pathname = `/${m[1]}/sign-in`
  url.search = '?mode=signin'
  return NextResponse.redirect(url)
}

function cspFor(dev: boolean, nonce = Buffer.from(crypto.randomUUID()).toString('base64')): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    // Dev tools inject unnonced <style> tags; a nonce would cancel 'unsafe-inline', so dev drops it.
    dev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    // Style attributes (React style props on older screens) are layout only; scripts stay nonce-locked.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.ingest.sentry.io",
    // The on-device scanner runs in a same-origin worker (public/ocr), never a third-party host.
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ')
}

function security(request: NextRequest) {
  const headers = new Headers(request.headers)
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  // One nonce per request: the page is rendered with the same nonce the browser is told to trust.
  const csp = cspFor(process.env.NODE_ENV !== 'production', nonce)
  headers.set('x-nonce', nonce)
  headers.set('Content-Security-Policy', csp)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set('Content-Security-Policy', csp)
  return response
}

export const config = {
  matcher: [{
    // Root-level PWA assets (sw.js, manifest, icons) must never be locale-prefixed.
    source: '/((?!_next/static|_next/image|favicon.ico|favicon.png|sw.js|mockServiceWorker.js|manifest.webmanifest|icons/|ocr/).*)',
    missing: [{ type: 'header', key: 'next-router-prefetch' }, { type: 'header', key: 'purpose', value: 'prefetch' }],
  }],
}
