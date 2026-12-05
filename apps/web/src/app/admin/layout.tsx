// Author: Nahid Hasan Rayan (NHR)
// Admin: English-only, no locale, desktop-first. Not part of the student path.
import type { Metadata } from 'next'
import '../globals.css'
import { geistSans, geistMono, instrumentSerif } from '@/lib/fonts'

export const metadata: Metadata = { title: 'Payung admin', robots: { index: false, follow: false } }

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable}`}>
      <body>
        <div className="app-shell">
          <nav className="sidebar" aria-label="Admin">
            <span className="wordmark" style={{ padding: '0 12px 16px' }}>Payung · admin</span>
            <a href="/admin" aria-current="page">Overview</a>
            <a href="/admin/users">Users</a>
            <a href="/admin/errors">Errors</a>
            <a href="/admin/problems">Problems</a>
            <a href="/admin/settings">Settings</a>
          </nav>
          <main id="main" className="main">{children}</main>
        </div>
      </body>
    </html>
  )
}
