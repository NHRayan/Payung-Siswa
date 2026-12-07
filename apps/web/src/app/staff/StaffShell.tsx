// Author: Nahid Hasan Rayan (NHR)
'use client'
// Gate and frame for every staff page: signed in, staff or admin, and verified with the authenticator.
import { useEffect, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { usePathname } from 'next/navigation'
import { PayungMark } from '@/components/canopy/Canopy'
import { NightLayers } from '@/components/ui/night-field'
import { CreditLines, ENGLISH_CREDIT } from '@/components/site/SiteCredit'
import { call, useStatus, StaffError, type Status } from './api'
import ws from '@/styles/workspace.module.css'
import st from '@/styles/staff.module.css'

export function roleLabel(s: Status) {
  if (s.isAdmin) return 'Admin'
  if (s.roles.includes('iss')) return 'Society representative'
  return 'UTM International'
}

export function StaffShell({ children }: { children: (status: Status) => ReactNode }) {
  const status = useStatus()
  const path = usePathname() ?? ''
  const cur = (href: string) => (href === '/staff' ? path === '/staff' || path.startsWith('/staff/cases') : path.startsWith(href)) ? 'page' as const : undefined
  const err = status.error instanceof StaffError ? status.error : null
  const admin = Boolean(status.data?.isAdmin && status.data.level === 'aal2')
  // Unreviewed security alerts, shown on the Security link so attacks are noticed from any page.
  const sec = useQuery({ queryKey: ['security-events', 'open'], enabled: admin, refetchInterval: 60_000,
    queryFn: () => call<{ items: unknown[] }>('/api/v1/admin/security/events?open=1').then((r) => r.items) })
  const secOpen = sec.data?.length ?? 0
  const needsSignIn = err?.status === 401 || (status.data && status.data.level !== 'aal2')

  useEffect(() => { if (needsSignIn) window.location.replace('/en/sign-in?staff=1') }, [needsSignIn])

  async function signOut() {
    try { await fetch('/api/v1/me/sign-out', { method: 'POST' }) } finally { window.location.replace('/en/sign-in?mode=signin') }
  }

  return (
    <div className={st.shell}>
      <header className={st.top}>
        <NightLayers />
        <div className={st.topBar}>
          <a href="/staff" aria-label="Queue"><PayungMark size={30} /></a>
          <span className={st.topTitle}>Payung workspace</span>
          {status.data && <span className={st.role}>{roleLabel(status.data)}</span>}
          {status.data?.level === 'aal2' && (
            <nav className={st.nav} aria-label="Workspace">
              <a href="/staff" aria-current={cur('/staff')}>Queue</a>
              <a href="/staff/availability" aria-current={cur('/staff/availability')}>Availability</a>
              {status.data.isAdmin && <>
                <a href="/staff/insights" aria-current={cur('/staff/insights')}>Control Room</a>
                <a href="/staff/users" aria-current={cur('/staff/users')}>People</a>
                <a href="/staff/security" aria-current={cur('/staff/security')}>Security{secOpen > 0 && <span className={st.navBadge} aria-label={`${secOpen} to review`}>{secOpen > 99 ? '99+' : secOpen}</span>}</a>
                <a href="/staff/ask" aria-current={cur('/staff/ask')}>Ask NHR</a>
                <a href="/staff/feedback" aria-current={cur('/staff/feedback')}>Feedback</a>
                <a href="/staff/team" aria-current={cur('/staff/team')}>Team</a>
              </>}
              <a href="/en/home">Student app</a>
            </nav>
          )}
          <button type="button" className={st.topLink} onClick={() => void signOut()}>Sign out</button>
        </div>
      </header>
      <main id="main" className={st.body}>
        {status.isPending || needsSignIn ? <p className={ws.cardSub}>Checking your access…</p>
          : err ? (
            <section className={ws.card}>
              <h1 className={ws.cardTitle}>No staff access</h1>
              <p className={ws.cardSub}>{err.message}</p>
              <button type="button" className={ws.btn} onClick={() => void signOut()}>Sign in with another account</button>
            </section>
          ) : children(status.data!)}
        <CreditLines {...ENGLISH_CREDIT} compact />
      </main>
    </div>
  )
}
