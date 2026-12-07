// Author: Nahid Hasan Rayan (NHR)
// Staff and Society workspace: English only, no locale, phone and desktop.
import type { Metadata } from 'next'
import { StaffProviders } from './StaffProviders'

export const metadata: Metadata = { title: 'Payung staff', robots: { index: false, follow: false } }

// Render per request: the CSP allows scripts only with the nonce the proxy issues for each request,
// and a prebuilt static page carries none, so the browser would refuse every script and the
// workspace would never get past "Checking your access".
export const dynamic = 'force-dynamic'

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  // The root layout owns <html> and <body>; a second document root here broke hydration.
  return <div lang="en" dir="ltr"><StaffProviders>{children}</StaffProviders></div>
}
