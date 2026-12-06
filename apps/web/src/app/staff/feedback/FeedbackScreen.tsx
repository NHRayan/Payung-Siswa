// Author: Nahid Hasan Rayan (NHR)
'use client'
// Feedback and problem reports from students: read, note, and move through New, Replied, Fixed.
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { StaffShell } from '../StaffShell'
import { call, ago, StaffError, type Status } from '../api'
import ws from '@/styles/workspace.module.css'
import st from '@/styles/staff.module.css'
import c from '@/styles/control.module.css'

type ProblemStatus = 'open' | 'replied' | 'resolved' | 'spam'
interface Problem { id: string; type: string; message: string; page: string | null; email: string | null; status: ProblemStatus; adminNotes: string | null; replyRequested: boolean; createdAt: string }
const LABEL: Record<ProblemStatus, string> = { open: 'New', replied: 'Replied', resolved: 'Fixed', spam: 'Not relevant' }

function Feedback({ me }: { me: Status }) {
  const qc = useQueryClient()
  const [filter, setFilter] = useState<ProblemStatus | 'all'>('open')
  const [error, setError] = useState<string | null>(null)
  const list = useQuery({ queryKey: ['admin-problems', filter], enabled: me.isAdmin,
    queryFn: () => call<Problem[]>(`/api/v1/admin/problems${filter === 'all' ? '' : `?status=${filter}`}`) })

  async function patch(id: string, body: { status?: ProblemStatus; adminNotes?: string }) {
    setError(null)
    try { await call(`/api/v1/admin/problems/${id}`, { method: 'PATCH', body: JSON.stringify({ schemaVersion: 1, ...body }) }); await qc.invalidateQueries({ queryKey: ['admin-problems'] }) }
    catch (e) { setError(e instanceof StaffError ? e.message : 'Could not save.') }
  }

  if (!me.isAdmin) return <section className={ws.card}><p className={ws.cardSub}>Only admins can read feedback.</p></section>
  return (
    <>
      <header className={ws.headText}>
        <h1 className={ws.title}>Feedback</h1>
        <p className={ws.lead}>What students reported from the Send feedback page. Feedback is named, so you can reply by email when they asked for one.</p>
      </header>
      <div className={c.tabs} role="tablist" aria-label="Filter">
        {(['open', 'replied', 'resolved', 'all'] as const).map((f) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} className={c.tab} onClick={() => setFilter(f)}>{f === 'all' ? 'All' : LABEL[f]}</button>
        ))}
      </div>
      {error && <p className={ws.warn} role="alert">{error}</p>}
      {list.isPending ? <p className={ws.cardSub}>Loading…</p> : list.error || !list.data ? <p className={ws.warn}>Feedback could not load.</p> : list.data.length === 0 ? (
        <p className={ws.cardSub}>Nothing here.</p>
      ) : (
        <ul className={st.rows}>
          {list.data.map((p) => (
            <li key={p.id} className={st.row}>
              <div className={st.rowTop}><span className={st.subject}>{p.type}</span><span className={c.badge} data-state={p.status === 'open' ? 'warn' : 'ok'}>{LABEL[p.status]}</span></div>
              <p className={c.message}>{p.message}</p>
              <span className={st.meta}>{ago(p.createdAt)}{p.page ? ` · on ${p.page}` : ''}{p.email ? ` · ${p.email}` : ''}{p.replyRequested ? ' · wants a reply' : ''}</span>
              {p.adminNotes && <span className={st.meta}>Note: {p.adminNotes}</span>}
              <div className={c.actions}>
                {p.replyRequested && p.email && <a className={ws.linkBtn} href={`mailto:${p.email}?subject=${encodeURIComponent('Re: your Payung feedback')}`}>Reply by email</a>}
                {p.status !== 'replied' && <button type="button" className={ws.linkBtn} onClick={() => void patch(p.id, { status: 'replied' })}>Mark replied</button>}
                {p.status !== 'resolved' && <button type="button" className={ws.linkBtn} onClick={() => void patch(p.id, { status: 'resolved' })}>Mark fixed</button>}
                <button type="button" className={ws.linkBtn} onClick={() => { const n = window.prompt('Note for the team', p.adminNotes ?? ''); if (n !== null) void patch(p.id, { adminNotes: n.slice(0, 2000) }) }}>Add note</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export function FeedbackScreen() {
  return <StaffShell>{(me) => <Feedback me={me} />}</StaffShell>
}
