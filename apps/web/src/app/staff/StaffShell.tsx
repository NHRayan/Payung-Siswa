// Author: Nahid Hasan Rayan (NHR)
'use client'
// Gate and frame for every staff page: signed in, staff or admin, and verified with the authenticator.
import { useEffect, type ReactNode } from 'react'
import { PayungMark } from '@/components/canopy/Canopy'
import { NightLayers } from '@/components/ui/night-field'
import { CreditLines, ENGLISH_CREDIT } from '@/components/site/SiteCredit'
import { useStatus, StaffError, type Status } from './api'
import ws from '@/styles/workspace.module.css'
import st from '@/styles/staff.module.css'

export function roleLabel(s: Status) {
  if (s.isAdmin) return 'Admin'
  if (s.roles.includes('iss')) return 'Society representative'
  return 'UTM International'
}

export function StaffShell({ children }: { children: (status: Status) => ReactNode }) {
  const status = useStatus()
  const err = status.error instanceof StaffError ? status.error : null
  const needsSignIn = err?.status === 401 || (status.data && status.data.level !== 'aal2')

  useEffect(() => { if (needsSignIn) window.location.replace('/staff/sign-in') }, [needsSignIn])

  async function signOut() {
    try { await fetch('/api/v1/me/sign-out', { method: 'POST' }) } finally { window.location.replace('/staff/sign-in') }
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
              <a href="/staff">Queue</a>
              <a href="/staff/availability">Availability</a>
              {status.data.isAdmin && <>
                <a href="/staff/insights">Control Room</a>
                <a href="/staff/ask">Ask NHR</a>
                <a href="/staff/users">Users</a>
                <a href="/staff/feedback">Feedback</a>
                <a href="/staff/team">Team</a>
              </>}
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
