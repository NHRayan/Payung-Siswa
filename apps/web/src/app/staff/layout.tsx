// Author: Nahid Hasan Rayan (NHR)
// Staff and Society workspace: English only, no locale, phone and desktop.
import type { Metadata } from 'next'
import '../globals.css'
import { geistSans, geistMono, instrumentSerif } from '@/lib/fonts'
import { StaffProviders } from './StaffProviders'

export const metadata: Metadata = { title: 'Payung staff', robots: { index: false, follow: false } }

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable}`}>
      <body><StaffProviders>{children}</StaffProviders></body>
    </html>
  )
}
