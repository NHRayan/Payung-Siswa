// Author: Nahid Hasan Rayan (NHR)
// Per-request CSP nonce for pages plus locale routing. API routes carry their own strict CSP from next.config.ts.
import { NextResponse, type NextRequest } from 'next/server'
import createMiddleware from 'next-intl/middleware'
import { routing } from '@/i18n/routing'

const intl = createMiddleware(routing)

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  // API and admin are not localized; everything else resolves a locale.
  if (pathname.startsWith('/api') || pathname.startsWith('/admin')) {
    return security(request)
  }
  // Let next-intl resolve the locale (URL prefix, then cookie), then layer the CSP.
  const intlResponse = intl(request)
  if (intlResponse) {
    const csp = cspFor(false)
    intlResponse.headers.set('Content-Security-Policy', csp)
    return intlResponse
  }
  return security(request)
}

function cspFor(dev: boolean): string {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'nonce-${nonce}'${dev ? " 'unsafe-inline'" : ''}`,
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
  headers.set('x-nonce', nonce)
  headers.set('Content-Security-Policy', cspFor(process.env.NODE_ENV === 'development'))
  const response = NextResponse.next({ request: { headers } })
  response.headers.set('Content-Security-Policy', cspFor(process.env.NODE_ENV === 'development'))
  return response
}

export const config = {
  matcher: [{
    // Root-level PWA assets (sw.js, manifest, icons) must never be locale-prefixed.
    source: '/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/|ocr/).*)',
    missing: [{ type: 'header', key: 'next-router-prefetch' }, { type: 'header', key: 'purpose', value: 'prefetch' }],
  }],
}
