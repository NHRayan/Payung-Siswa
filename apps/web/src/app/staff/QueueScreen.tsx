// Author: Nahid Hasan Rayan (NHR)
'use client'
// One queue for visits, questions and letters in the signed-in person's scope (enforced in SQL).
import { useState } from 'react'
import { StatusChip } from '@/components/canopy/Canopy'
import { StaffShell, roleLabel } from './StaffShell'
import { useQueue, useStaffAppts, ago, klTime, type QueueItem, type Status } from './api'
import ws from '@/styles/workspace.module.css'
import st from '@/styles/staff.module.css'

const TABS = ['action', 'mine', 'waiting', 'closed'] as const
type Tab = (typeof TABS)[number]
const TAB_LABEL: Record<Tab, string> = { action: 'Needs action', mine: 'Assigned to me', waiting: 'Waiting on student', closed: 'Closed' }
export const CASE_LABEL: Record<string, string> = { open: 'New', triage: 'Being reviewed', awaiting_student: 'Waiting on student', in_progress: 'In progress', resolved: 'Resolved', closed: 'Closed' }
export const CASE_TONE: Record<string, 'ok' | 'soon' | 'late' | 'info' | 'neutral'> = { open: 'soon', triage: 'info', awaiting_student: 'neutral', in_progress: 'info', resolved: 'ok', closed: 'neutral' }
const KIND: Record<string, string> = { appointment: 'Visit', enquiry: 'Question', service_request: 'Letter', complaint: 'Complaint', referral: 'Referral', ai_escalation: 'Ask NHR' }

function inTab(c: QueueItem, tab: Tab, me: string) {
  if (tab === 'action') return c.status === 'open' || c.status === 'triage' || (c.status === 'in_progress' && !c.ownerUserId)
  if (tab === 'mine') return c.ownerUserId === me && !['resolved', 'closed'].includes(c.status)
  if (tab === 'waiting') return c.status === 'awaiting_student'
  return c.status === 'resolved' || c.status === 'closed'
}

function Queue({ status }: { status: Status }) {
  const [tab, setTab] = useState<Tab>('action')
  const queue = useQueue(true)
  const appts = useStaffAppts(true)
  const items = queue.data ?? []
  const shown = items.filter((c) => inTab(c, tab, status.userId))
  const apptFor = (caseId: string) => (appts.data ?? []).find((a) => a.caseId === caseId)

  return (
    <>
      <header className={ws.headText}>
        <h1 className={ws.title}>Queue</h1>
        <p className={ws.lead}>{roleLabel(status)} · visits, questions and letters sent to your team. Updates every 30 seconds.</p>
      </header>
      <div className={st.tabs} role="group" aria-label="Filter">
        {TABS.map((k) => (
          <button key={k} type="button" className={st.tab} aria-pressed={tab === k} onClick={() => setTab(k)}>
            {TAB_LABEL[k]}<span className={st.count}>{items.filter((c) => inTab(c, k, status.userId)).length}</span>
          </button>
        ))}
      </div>
      {queue.isPending ? <p className={ws.cardSub}>Loading…</p>
        : queue.error ? <p className={ws.warn}>The queue could not load. Refresh the page.</p>
        : shown.length === 0 ? <section className={ws.card}><p className={ws.cardSub}>Nothing here. New requests appear automatically.</p></section>
        : (
          <ul className={st.rows}>
            {shown.map((c) => {
              const a = apptFor(c.id)
              const overdue = c.status === 'open' && Date.now() - new Date(c.createdAt).getTime() > 24 * 3_600_000
              return (
                <li key={c.id}>
                  <a href={`/staff/cases/${c.id}`} className={st.row}>
                    <div className={st.rowTop}>
                      <span className={st.ref}>{c.ref} · {KIND[c.type] ?? c.type}</span>
                      <StatusChip tone={overdue ? 'late' : CASE_TONE[c.status] ?? 'neutral'}>{overdue ? 'Overdue' : CASE_LABEL[c.status] ?? c.status}</StatusChip>
                    </div>
                    <span className={st.subject}>{c.subject}</span>
                    {(c.studentName || c.studentMatric) && <span className={st.meta}>{[c.studentName, c.studentMatric].filter(Boolean).join(' · ')}</span>}
                    <span className={st.meta}>
                      Waiting {ago(c.createdAt)}{a ? ` · Visit ${a.status}${a.startsAt ? `, ${klTime(a.startsAt)}` : ', time to offer'}` : ''}{c.ownerUserId === status.userId ? ' · You' : ''}
                    </span>
                  </a>
                </li>
              )
            })}
          </ul>
        )}
    </>
  )
}

export function QueueScreen() {
  return <StaffShell>{(status) => <Queue status={status} />}</StaffShell>
}
