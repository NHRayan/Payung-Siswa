// Author: Nahid Hasan Rayan (NHR)
'use client'
// Admins give and remove workspace access. Every change needs a reason and is written to the audit log.
import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { StaffShell } from '../StaffShell'
import { call, StaffError, type Status } from '../api'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'
import st from '@/styles/staff.module.css'

interface Member { userId: string; email: string; role: 'utm_staff' | 'iss' | 'admin'; officeId: string | null; displayName: string | null }
const ROLE: Record<Member['role'], string> = { utm_staff: 'Office staff', iss: 'Society representative', admin: 'Admin' }

function Team({ me }: { me: Status }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['team'], queryFn: () => call<{ items: Member[]; offices: { id: string; name: string }[] }>('/api/v1/admin/team') })
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Member['role']>('iss')
  const [officeId, setOfficeId] = useState('')
  const [name, setName] = useState('')
  const [reason, setReason] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function act(fn: () => Promise<string>) {
    setBusy(true); setMsg(null)
    try { setMsg(await fn()); await qc.invalidateQueries({ queryKey: ['team'] }) }
    catch (e) { setMsg(e instanceof StaffError ? e.message : 'Something went wrong. Try again.') }
    finally { setBusy(false) }
  }
  const grant = (e: FormEvent) => { e.preventDefault(); void act(async () => {
    await call('/api/v1/admin/team', { method: 'POST', body: JSON.stringify({ email, role, officeId: role === 'utm_staff' ? officeId || null : null, displayName: name || undefined, reason }) })
    setEmail(''); setName(''); setReason('')
    return 'Access given. They sign in at /staff/sign-in and set up their authenticator.'
  }) }

  if (!me.isAdmin) return <section className={ws.card}><p className={ws.cardSub}>Only admins can manage the team.</p></section>
  if (q.isPending) return <p className={ws.cardSub}>Loading…</p>
  if (q.error || !q.data) return <p className={ws.warn}>The team could not load. Refresh the page.</p>

  return (
    <>
      <header className={ws.headText}>
        <h1 className={ws.title}>Team</h1>
        <p className={ws.lead}>Give workspace access to people who already have a Payung account. Every change is audited.</p>
      </header>
      {msg && <p className={ws.cardSub} role="status">{msg}</p>}
      <div className={st.grid}>
        <section className={ws.card} aria-labelledby="members">
          <h2 id="members" className={ws.cardTitle}>People with access</h2>
          <ul className={st.rows}>
            {q.data.items.map((m) => (
              <li key={`${m.userId}-${m.role}`} className={st.row}>
                <div className={st.rowTop}><span className={st.subject}>{m.displayName ?? m.email}</span><span className={st.meta}>{ROLE[m.role]}</span></div>
                <span className={st.meta}>{m.email}{m.officeId ? ` · ${q.data.offices.find((o) => o.id === m.officeId)?.name ?? m.officeId}` : ''}</span>
                {!(m.role === 'admin' && m.userId === me.userId) && (
                  <button type="button" className={ws.linkBtn} disabled={busy} onClick={() => {
                    const why = window.prompt(`Why remove ${ROLE[m.role]} access for ${m.email}?`)
                    if (why && why.trim().length >= 3) void act(async () => { await call('/api/v1/admin/team/revoke', { method: 'POST', body: JSON.stringify({ userId: m.userId, role: m.role, reason: why.trim() }) }); return 'Access removed.' })
                  }}>Remove access</button>
                )}
              </li>
            ))}
          </ul>
        </section>
        <form className={ws.card} onSubmit={grant} aria-labelledby="give">
          <h2 id="give" className={ws.cardTitle}>Give access</h2>
          <label className={s.field}><span className={s.label}>Their Payung account email</span>
            <input type="email" className={s.input} value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" required /></label>
          <label className={s.field}><span className={s.label}>Role</span>
            <select className={s.input} value={role} onChange={(e) => setRole(e.target.value as Member['role'])}>
              <option value="iss">Society representative</option><option value="utm_staff">Office staff</option><option value="admin">Admin</option>
            </select></label>
          {role === 'utm_staff' && (
            <label className={s.field}><span className={s.label}>Office</span>
              <select className={s.input} value={officeId} onChange={(e) => setOfficeId(e.target.value)}>
                <option value="">All offices</option>
                {q.data.offices.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select></label>
          )}
          {role !== 'admin' && <label className={s.field}><span className={s.label}>Name shown to students (optional)</span>
            <input className={s.input} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>}
          <label className={s.field}><span className={s.label}>Reason (kept in the audit log)</span>
            <input className={s.input} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} required /></label>
          <button className={ws.btnPrimary} disabled={busy || !email || reason.trim().length < 3}>Give access</button>
        </form>
        <ResetPassword />
      </div>
    </>
  )
}

/** Sets a temporary password for someone who forgot theirs. Shown once, here only. */
function ResetPassword() {
  const [email, setEmail] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ email: string; temporaryPassword: string } | null>(null)
  const [copied, setCopied] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!window.confirm(`Set a new temporary password for ${email}? Their current password stops working.`)) return
    setBusy(true); setError(null); setDone(null); setCopied(false)
    try {
      setDone(await call<{ email: string; temporaryPassword: string }>('/api/v1/admin/team/password', { method: 'POST', body: JSON.stringify({ email, reason }) }))
      setEmail(''); setReason('')
    } catch (err) { setError(err instanceof StaffError ? err.message : 'Something went wrong. Try again.') }
    finally { setBusy(false) }
  }

  return (
    <form className={ws.card} onSubmit={submit} aria-labelledby="reset">
      <h2 id="reset" className={ws.cardTitle}>Reset a password</h2>
      <p className={ws.cardSub}>For a student or staff member who forgot theirs. Check it is really them first, for example a message from their account email.</p>
      <label className={s.field}><span className={s.label}>Their account email</span>
        <input type="email" className={s.input} value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" required /></label>
      <label className={s.field}><span className={s.label}>How you checked it is them (kept in the audit log)</span>
        <input className={s.input} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} required /></label>
      <button className={ws.btnPrimary} disabled={busy || !email || reason.trim().length < 3}>Set a temporary password</button>
      {error && <p className={ws.warn} role="alert">{error}</p>}
      {done && (
        <div role="status" className={ws.cardSub}>
          <p>Temporary password for <strong dir="ltr">{done.email}</strong>. It is shown only now:</p>
          <p><code dir="ltr" style={{ fontSize: 18, letterSpacing: '0.04em' }}>{done.temporaryPassword}</code>{' '}
            <button type="button" className={ws.linkBtn} onClick={() => { void navigator.clipboard?.writeText(done.temporaryPassword).then(() => setCopied(true)) }}>{copied ? 'Copied' : 'Copy'}</button></p>
          <p>Send it to them privately. They sign in with it, then choose their own password in Settings.</p>
        </div>
      )}
    </form>
  )
}

export function TeamScreen() {
  return <StaffShell>{(me) => <Team me={me} />}</StaffShell>
}
