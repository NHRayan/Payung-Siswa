// Author: Nahid Hasan Rayan (NHR)
// Staff and Society workspace: English only, no locale, phone and desktop.
import type { Metadata } from 'next'
import { StaffProviders } from './StaffProviders'

export const metadata: Metadata = { title: 'Payung staff', robots: { index: false, follow: false } }

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  // The root layout owns <html> and <body>; a second document root here broke hydration.
  return <div lang="en" dir="ltr"><StaffProviders>{children}</StaffProviders></div>
}
