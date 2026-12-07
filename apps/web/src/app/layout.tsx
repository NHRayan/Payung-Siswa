// Author: Nahid Hasan Rayan (NHR)
import type { Metadata, Viewport } from 'next'
import './globals.css'
import { geistSans, geistMono, instrumentSerif, notoSc } from '@/lib/fonts'

export const metadata: Metadata = {
  title: 'Payung',
  description: 'Know the date to apply by. Planning aid for UTM KL students, not official advice.',
  applicationName: 'Payung',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/favicon.png', sizes: '64x64', type: 'image/png' }],
    apple: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
  },
  appleWebApp: { capable: true, title: 'Payung', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
}

// Every page renders per request. The CSP trusts only scripts carrying that request's nonce, and a
// page prebuilt at deploy time has none, so the browser would refuse its scripts (the landing page
// and the staff workspace were stuck before their code could run).
export const dynamic = 'force-dynamic'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="" dir="ltr" className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} ${notoSc.variable}`}>
      <body>{children}</body>
    </html>
  )
}
