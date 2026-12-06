// Author: Nahid Hasan Rayan (NHR)
import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

const security = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
]

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@payung/contract', '@payung/engine'],
  serverExternalPackages: ['postgres', '@sentry/node', 'nodemailer'],
  // The legacy admin pages now live in the staff workspace, behind the authenticator.
  async redirects() {
    return [
      { source: '/admin', destination: '/staff/insights', permanent: false },
      { source: '/admin/:path*', destination: '/staff/insights', permanent: false },
    ]
  },
  async headers() {
    return [
      { source: '/:path*', headers: security },
      // API responses are data only. Nothing may load or frame them.
      { source: '/api/:path*', headers: [{ key: 'Content-Security-Policy', value: "default-src 'none'; frame-ancestors 'none'" }] },
    ]
  },
}
export default withNextIntl(config)
