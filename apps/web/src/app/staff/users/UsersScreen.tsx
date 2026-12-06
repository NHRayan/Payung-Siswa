// Author: Nahid Hasan Rayan (NHR)
'use client'
// Users: find an account by email, see when it was last used, and act on it. Every action is audited.
import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { StaffShell } from '../StaffShell'
import { call, ago, StaffError, type Status } from '../api'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'
import st from '@/styles/staff.module.css'
import c from '@/styles/control.module.css'

interface Row { id: string; email: string; displayName?: string | null; matricNo?: string | null; disabled: boolean; createdAt: string; lastSeenAt: string | null; obligationCount: number }

function Users({ me }: { me: Status }) {
  const qc = useQueryClient()
  const [term, setTerm] = useState('')
  const [query, setQuery] = useState('')
  const [msg, setMsg] = useState<{ text: string; secret?: string; mfa?: boolean } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const list = useQuery({ queryKey: ['admin-users', query], enabled: me.isAdmin,
    queryFn: () => call<{ data: Row[]; nextCursor: string | null }>(`/api/v1/admin/users?limit=50${query ? `&q=${encodeURIComponent(query)}` : ''}`) })

  async function act(id: string, fn: () => Promise<{ text: string; secret?: string }>) {
    setBusy(id); setMsg(null)
    try { setMsg(await fn()); await qc.invalidateQueries({ queryKey: ['admin-users'] }) }
    catch (e) { setMsg(e instanceof StaffError ? { text: e.message, mfa: e.code === 'MFA_REQUIRED' } : { text: 'Something went wrong. Try again.' }) }
    finally { setBusy(null) }
  }
  const search = (e: FormEvent) => { e.preventDefault(); setQuery(term.trim()) }

  if (!me.isAdmin) return <section className={ws.card}><p className={ws.cardSub}>Only admins can manage users.</p></section>

  return (
    <>
      <header className={ws.headText}>
        <h1 className={ws.title}>Users</h1>
        <p className={ws.lead}>Find an account by name, email or matric number. Suspending, resetting a password and resetting an authenticator are all written to the audit log.</p>
      </header>
      <form className={c.search} onSubmit={search} role="search">
        <label className="sr-only" htmlFor="user-q">Search by name, email or matric</label>
        <input id="user-q" className={s.input} type="search" placeholder="Search by name, email or matric" value={term} onChange={(e) => setTerm(e.target.value)} dir="ltr" />
        <button className={ws.btnPrimary}>Search</button>
      </form>
      {msg && (
        <div className={msg.secret ? c.secret : ws.cardSub} role="status">
          <p>{msg.text}</p>
          {msg.secret && <p><code dir="ltr">{msg.secret}</code> <button type="button" className={ws.linkBtn} onClick={() => void navigator.clipboard?.writeText(msg.secret!)}>Copy</button></p>}
          {msg.mfa && <p><a className={ws.linkBtn} href="/staff/sign-in">Confirm with your authenticator</a>, then try again.</p>}
        </div>
      )}
      {list.isPending ? <p className={ws.cardSub}>Loading…</p> : list.error || !list.data ? <p className={ws.warn}>Users could not load.</p> : list.data.data.length === 0 ? (
        <p className={ws.cardSub}>No accounts match.</p>
      ) : (
        <ul className={st.rows}>
          {list.data.data.map((u) => (
            <li key={u.id} className={st.row}>
              <div className={st.rowTop}>
                <span className={st.subject} dir="ltr">{u.email}</span>
                <span className={c.badge} data-state={u.disabled ? 'off' : 'ok'}>{u.disabled ? 'Suspended' : 'Active'}</span>
              </div>
              {(u.displayName || u.matricNo) && <span className={st.meta}>{u.displayName ?? ''}{u.displayName && u.matricNo ? ' · ' : ''}{u.matricNo && <span dir="ltr">{u.matricNo}</span>}</span>}
              <span className={st.meta}>Joined {ago(u.createdAt)} · {u.lastSeenAt ? `last seen ${ago(u.lastSeenAt)}` : 'not seen since joining'}</span>
              {u.id !== me.userId && (
                <div className={c.actions}>
                  <button type="button" className={ws.linkBtn} disabled={busy === u.id} onClick={() => {
                    const reason = window.prompt(`How did you confirm this is really ${u.email}? (kept in the audit log)`)
                    if (reason && reason.trim().length >= 3) void act(u.id, async () => {
                      const r = await call<{ temporaryPassword: string }>('/api/v1/admin/team/password', { method: 'POST', body: JSON.stringify({ email: u.email, reason: reason.trim() }) })
                      return { text: `Temporary password for ${u.email}. Shown only now; send it privately.`, secret: r.temporaryPassword }
                    })
                  }}>Reset password</button>
                  <button type="button" className={ws.linkBtn} disabled={busy === u.id} onClick={() => {
                    if (window.confirm(`Remove the authenticator for ${u.email}? They set up a new one at their next staff sign-in.`)) void act(u.id, async () => {
                      const r = await call<{ removed: number }>(`/api/v1/admin/users/${u.id}/mfa-reset`, { method: 'POST' })
                      return { text: r.removed ? 'Authenticator removed. They enrol a new one at /staff/sign-in.' : 'This account had no authenticator.' }
                    })
                  }}>Reset authenticator</button>
                  <button type="button" className={ws.linkBtn} disabled={busy === u.id} onClick={() => {
                    if (window.confirm(`${u.disabled ? 'Restore' : 'Suspend'} ${u.email}?`)) void act(u.id, async () => {
                      await call(`/api/v1/admin/users/${u.id}`, { method: 'PATCH', body: JSON.stringify({ disabled: !u.disabled }) })
                      return { text: u.disabled ? 'Account restored.' : 'Account suspended. They can no longer use Payung.' }
                    })
                  }}>{u.disabled ? 'Restore' : 'Suspend'}</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export function UsersScreen() {
  return <StaffShell>{(me) => <Users me={me} />}</StaffShell>
}
