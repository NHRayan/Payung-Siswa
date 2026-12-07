// Author: Nahid Hasan Rayan (NHR)
import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

const security = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()' },
]

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  agentRules: false,
  transpilePackages: ['@payung/contract', '@payung/engine'],
  serverExternalPackages: ['postgres', '@sentry/node', 'nodemailer'],
  // The legacy admin pages now live in the staff workspace, behind the authenticator.
  async redirects() {
    return [
      { source: '/admin', destination: '/staff/insights', permanent: false },
      { source: '/admin/:path*', destination: '/staff/insights', permanent: false },
      // One sign-in page for everyone: staff get their authenticator step there.
      { source: '/staff/sign-in', destination: '/en/sign-in?staff=1', permanent: false },
      // Legacy student pages from before the redesign now point at their replacements.
      { source: '/:locale(en|ms|zh-Hans|ar)/me', destination: '/:locale/me/settings', permanent: false },
      { source: '/:locale(en|ms|zh-Hans|ar)/me/privacy', destination: '/:locale/me/settings', permanent: false },
      { source: '/:locale(en|ms|zh-Hans|ar)/me/sign-in', destination: '/:locale/sign-in?mode=signin', permanent: false },
      { source: '/:locale(en|ms|zh-Hans|ar)/rules', destination: '/:locale/plan', permanent: false },
      { source: '/:locale(en|ms|zh-Hans|ar)/check', destination: '/:locale#rule', permanent: false },
      { source: '/:locale(en|ms|zh-Hans|ar)/kit', destination: '/:locale/academic', permanent: false },
      { source: '/:locale(en|ms|zh-Hans|ar)/kit/:id', destination: '/:locale/academic', permanent: false },
      { source: '/:locale(en|ms|zh-Hans|ar)/help/:id', destination: '/:locale/help', permanent: false },
      { source: '/:locale(en|ms|zh-Hans|ar)/appointments', destination: '/:locale/requests', permanent: false },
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
