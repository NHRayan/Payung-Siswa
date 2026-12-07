// Author: Nahid Hasan Rayan (NHR)
'use client'
// Ask NHR review: what students asked (redacted, no names), how NHR answered and how they rated
// it. Write an approved answer once and every similar question gets it; the questions students
// asked become phrasings that teach NHR to recognise it. Export the dataset for training later.
import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { StaffShell } from '../StaffShell'
import { call, ago, StaffError, type Status } from '../api'
import { INTENTS } from '@/lib/nhr/facts'
import ws from '@/styles/workspace.module.css'
import st from '@/styles/staff.module.css'
import c from '@/styles/control.module.css'
import r from '@/styles/nhr-review.module.css'

type Tab = 'needs_review' | 'answered' | 'all' | 'answers'
interface Overview { total: number; ai: number; faq: number; offline: number; up: number; down: number; review: number; answers: number }
interface Cluster { cluster: string; n: number; last: string; sample: string; answer: string | null; mode: string; status: string; up: number; down: number; minConfidence: number | null; intents: string[] | null; answerId: string | null }
interface Asked { id: string; at: string; question: string; answer: string | null; mode: string; answerStatus: string; feedback: number | null; feedbackReason: string | null; status: string; confidence: number | null; model: string | null }
interface Answer { id: string; question: string; answer: string; sourceTitle: string | null; sourceUrl: string | null; intents: string[]; phrases: string[]; status: string; version: number; updatedAt: string; shown: number; helpful: number; unhelpful: number }
interface Draft { id?: string; cluster?: string; question: string; answer: string; sourceTitle: string; sourceUrl: string; intents: string[]; phrases: string }

const TABS: Array<[Tab, string]> = [['needs_review', 'Needs review'], ['answered', 'Answered'], ['all', 'All questions'], ['answers', 'Approved answers']]
const MODE: Record<string, string> = { ai: 'AI', faq: 'Approved', offline: 'Checked facts', guide: 'Guide' }
const STATUS: Record<string, string> = { needs_review: 'Needs review', answered: 'Answered', fine: 'Fine', dismissed: 'Dismissed', new: 'New' }

function Kpi({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return <div className={c.kpi}><span className={c.kpiLabel}>{label}</span><span className={c.kpiValue}>{value}</span>{note && <span className={c.kpiNote}>{note}</span>}</div>
}

function Editor({ draft, onDone, onCancel }: { draft: Draft; onDone: (msg: string) => void; onCancel: () => void }) {
  const [d, setD] = useState(draft)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value })
  async function save(e: FormEvent, status: 'published' | 'draft') {
    e.preventDefault(); setBusy(true); setErr(null)
    try {
      await call('/api/v1/admin/nhr/answers', { method: 'POST', body: JSON.stringify({
        id: d.id, cluster: d.cluster, question: d.question, answer: d.answer, status,
        sourceTitle: d.sourceTitle.trim() || null, sourceUrl: d.sourceUrl.trim() || null, intents: d.intents,
        phrases: d.phrases.split('\n').map((p) => p.trim()).filter((p) => p.length > 1).slice(0, 30),
      }) })
      onDone(status === 'published' ? 'Published. Students get this answer within a minute.' : 'Saved as a draft.')
    } catch (x) { setErr(x instanceof StaffError ? x.message : 'Could not save.') } finally { setBusy(false) }
  }
  return (
    <form className={r.editor} onSubmit={(e) => void save(e, 'published')}>
      <label className={r.field}>Question, as a student would ask it
        <input value={d.question} onChange={set('question')} maxLength={300} required />
      </label>
      <label className={r.field}>Approved answer
        <textarea value={d.answer} onChange={set('answer')} maxLength={2000} required />
        <small>Plain words, real amounts and offices. Do not write the student's own dates: NHR adds those from their plan.</small>
      </label>
      <div className={r.row2}>
        <label className={r.field}>Official source title <input value={d.sourceTitle} onChange={set('sourceTitle')} maxLength={120} placeholder="UTM KL Registrar: student pass renewal" /></label>
        <label className={r.field}>Official source link <input value={d.sourceUrl} onChange={set('sourceUrl')} maxLength={500} placeholder="https://…" dir="ltr" type="url" /></label>
      </div>
      <div className={r.field}>Topics
        <div className={r.chips}>
          {INTENTS.filter((i) => i !== 'emergency').map((i) => (
            <button key={i} type="button" className={r.chip} aria-pressed={d.intents.includes(i)}
              onClick={() => setD({ ...d, intents: d.intents.includes(i) ? d.intents.filter((x) => x !== i) : [...d.intents, i].slice(0, 6) })}>{i}</button>
          ))}
        </div>
      </div>
      <label className={r.field}>Other ways students ask it (one per line)
        <textarea className={r.short} value={d.phrases} onChange={set('phrases')} />
        <small>{d.cluster ? 'The questions in this group are added automatically.' : 'Optional.'}</small>
      </label>
      {err && <p className={ws.warn} role="alert">{err}</p>}
      <div className={c.actions}>
        <button className={ws.btnPrimary} disabled={busy}>Publish</button>
        <button type="button" className={ws.linkBtn} disabled={busy} onClick={(e) => void save(e, 'draft')}>Save draft</button>
        <button type="button" className={ws.linkBtn} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

function ClusterDetail({ c: cl, onDone }: { c: Cluster; onDone: (msg: string) => void }) {
  const [editing, setEditing] = useState(false)
  const items = useQuery({ queryKey: ['nhr-cluster', cl.cluster], queryFn: () => call<{ items: Asked[] }>(`/api/v1/admin/nhr/cluster?key=${cl.cluster}`).then((x) => x.items) })
  async function mark(status: 'fine' | 'dismissed' | 'needs_review') {
    await call('/api/v1/admin/nhr/cluster', { method: 'POST', body: JSON.stringify({ cluster: cl.cluster, status }) })
    onDone(status === 'fine' ? 'Marked as fine.' : status === 'dismissed' ? 'Dismissed.' : 'Back in review.')
  }
  return (
    <div className={r.detail}>
      {items.isPending ? <p className={ws.cardSub}>Loading…</p> : !items.data ? <p className={ws.warn}>Could not load.</p> : (
        <ul className={r.asked}>
          {items.data.map((a) => (
            <li key={a.id}>
              <q>{a.question}</q>
              {a.answer && <p>{a.answer}</p>}
              <span className={r.pills}>
                <span className={r.pill}>{MODE[a.mode] ?? a.mode}</span>
                <span className={r.pill}>{a.answerStatus}</span>
                {a.confidence !== null && <span className={r.pill}>match {Math.round(a.confidence * 100)}%</span>}
                {a.feedback === 1 && <span className={r.pill} data-tone="up">helpful</span>}
                {a.feedback === -1 && <span className={r.pill} data-tone="down">not helpful{a.feedbackReason ? `: ${a.feedbackReason}` : ''}</span>}
                <span className={r.pill}>{ago(a.at)} ago</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {editing ? (
        <Editor draft={{ cluster: cl.cluster, question: cl.sample, answer: cl.answer ?? '', sourceTitle: '', sourceUrl: '', intents: (cl.intents ?? []).filter((i) => (INTENTS as string[]).includes(i)).slice(0, 6), phrases: '' }}
          onDone={(m) => { setEditing(false); onDone(m) }} onCancel={() => setEditing(false)} />
      ) : (
        <div className={c.actions}>
          <button type="button" className={ws.btnPrimary} onClick={() => setEditing(true)}>{cl.status === 'answered' ? 'Write a new answer' : 'Write the approved answer'}</button>
          {cl.status !== 'fine' && cl.status !== 'answered' && <button type="button" className={ws.linkBtn} onClick={() => void mark('fine')}>The answer was fine</button>}
          {cl.status !== 'dismissed' && cl.status !== 'answered' && <button type="button" className={ws.linkBtn} onClick={() => void mark('dismissed')}>Dismiss</button>}
          {cl.status !== 'needs_review' && cl.status !== 'answered' && <button type="button" className={ws.linkBtn} onClick={() => void mark('needs_review')}>Back to review</button>}
        </div>
      )}
    </div>
  )
}

function Answers({ onDone }: { onDone: (msg: string) => void }) {
  const [edit, setEdit] = useState<Answer | null>(null)
  const list = useQuery({ queryKey: ['nhr-answers'], queryFn: () => call<{ items: Answer[] }>('/api/v1/admin/nhr/answers').then((x) => x.items) })
  async function retire(a: Answer) {
    if (!window.confirm('Retire this answer? Its questions go back to review.')) return
    await call(`/api/v1/admin/nhr/answers?id=${a.id}`, { method: 'DELETE' })
    onDone('Retired.')
  }
  if (list.isPending) return <p className={ws.cardSub}>Loading…</p>
  if (!list.data) return <p className={ws.warn}>Answers could not load.</p>
  return (
    <>
      <div className={c.actions}>
        <button type="button" className={ws.btnPrimary} onClick={() => setEdit({ id: '', question: '', answer: '', sourceTitle: null, sourceUrl: null, intents: [], phrases: [], status: 'draft', version: 0, updatedAt: '', shown: 0, helpful: 0, unhelpful: 0 })}>New approved answer</button>
      </div>
      {edit && (
        <section className={ws.card}>
          <Editor draft={{ id: edit.id || undefined, question: edit.question, answer: edit.answer, sourceTitle: edit.sourceTitle ?? '', sourceUrl: edit.sourceUrl ?? '', intents: edit.intents, phrases: edit.phrases.join('\n') }}
            onDone={(m) => { setEdit(null); onDone(m) }} onCancel={() => setEdit(null)} />
        </section>
      )}
      {list.data.length === 0 ? <p className={ws.cardSub}>No approved answers yet. Open a question in Needs review and write one.</p> : (
        <ul className={st.rows}>
          {list.data.map((a) => (
            <li key={a.id} className={st.row}>
              <div className={st.rowTop}><span className={st.subject}>{a.question}</span><span className={c.badge} data-state={a.status === 'published' ? 'ok' : 'warn'}>{a.status === 'published' ? 'Live' : 'Draft'}</span></div>
              <p className={c.message}>{a.answer}</p>
              <span className={r.pills}>
                <span className={r.pill}>shown {a.shown}</span>
                <span className={r.pill} data-tone="up">helpful {a.helpful}</span>
                <span className={r.pill} data-tone="down">not helpful {a.unhelpful}</span>
                <span className={r.pill}>{a.phrases.length} phrasings · v{a.version}</span>
                {a.sourceUrl && <a className={ws.linkBtn} href={a.sourceUrl} target="_blank" rel="noopener noreferrer">{a.sourceTitle || 'Source'}</a>}
              </span>
              <div className={c.actions}>
                <button type="button" className={ws.linkBtn} onClick={() => setEdit(a)}>Edit</button>
                <button type="button" className={ws.linkBtn} onClick={() => void retire(a)}>Retire</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function Review({ me }: { me: Status }) {
  const qc = useQueryClient()
  const [tab, setTab] = useState<Tab>('needs_review')
  const [term, setTerm] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ text: string; mfa?: boolean } | null>(null)
  const data = useQuery({ queryKey: ['nhr-review', tab, q], enabled: me.isAdmin && tab !== 'answers',
    queryFn: () => call<{ overview: Overview; clusters: Cluster[] }>(`/api/v1/admin/nhr?status=${tab}${q ? `&q=${encodeURIComponent(q)}` : ''}`) })
  const overview = useQuery({ queryKey: ['nhr-review', 'overview'], enabled: me.isAdmin,
    queryFn: () => call<{ overview: Overview }>('/api/v1/admin/nhr?status=needs_review').then((x) => x.overview) })

  const done = (text: string) => { setMsg({ text }); setOpen(null); void qc.invalidateQueries({ queryKey: ['nhr-review'] }); void qc.invalidateQueries({ queryKey: ['nhr-answers'] }) }

  async function exportData() {
    setMsg(null)
    const res = await fetch('/api/v1/admin/nhr/export')
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null
      setMsg({ text: body?.error?.message ?? 'Export failed.', mfa: body?.error?.code === 'MFA_REQUIRED' })
      return
    }
    const blob = await res.blob()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'ask-nhr-dataset.jsonl'
    a.click()
    URL.revokeObjectURL(a.href)
    setMsg({ text: 'Dataset downloaded. Each line is one redacted conversation in chat format.' })
  }

  if (!me.isAdmin) return <section className={ws.card}><p className={ws.cardSub}>Only admins can review Ask NHR.</p></section>
  const o = overview.data
  const rated = o ? o.up + o.down : 0
  return (
    <>
      <header className={ws.headText}>
        <h1 className={ws.title}>Ask NHR review</h1>
        <p className={ws.lead}>Questions from the last 180 days, grouped by meaning. Names, matric numbers, emails and dates are removed before anything is stored, and no question is linked to a student. Write an approved answer once and every similar question gets it.</p>
      </header>
      {o && (
        <div className={r.kpis}>
          <Kpi label="Questions, 7 days" value={o.total} note={`${o.ai} AI · ${o.faq} approved · ${o.offline} checked facts`} />
          <Kpi label="Helpful" value={rated >= 5 ? `${Math.round((o.up / rated) * 100)}%` : '—'} note={rated >= 5 ? `${rated} ratings` : 'Shown from 5 ratings'} />
          <Kpi label="Needs review" value={o.review} note="Groups of questions" />
          <Kpi label="Approved answers" value={o.answers} note="Live for students" />
        </div>
      )}
      <div className={r.bar}>
        <div className={c.tabs} role="tablist" aria-label="Show">
          {TABS.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={c.tab} onClick={() => { setTab(k); setOpen(null) }}>{label}</button>)}
        </div>
        <button type="button" className={ws.linkBtn} onClick={() => void exportData()}>Export training dataset</button>
      </div>
      {msg && <div className={ws.cardSub} role="status"><p>{msg.text}</p>{msg.mfa && <p><a className={ws.linkBtn} href="/en/sign-in?reauth=1">Confirm with your authenticator</a>, then try again.</p>}</div>}
      {tab === 'answers' ? <Answers onDone={done} /> : (
        <>
          <form className={c.search} role="search" onSubmit={(e) => { e.preventDefault(); setQ(term.trim()) }}>
            <label className="sr-only" htmlFor="nhr-q">Search questions</label>
            <input id="nhr-q" className={r.searchInput} type="search" placeholder="Search questions" value={term} onChange={(e) => setTerm(e.target.value)} />
            <button className={ws.btnPrimary}>Search</button>
          </form>
          {data.isPending ? <p className={ws.cardSub}>Loading…</p> : data.error || !data.data ? <p className={ws.warn}>The review queue could not load.</p> : data.data.clusters.length === 0 ? (
            <p className={ws.cardSub}>{tab === 'needs_review' ? 'Nothing needs review. NHR answered everything it was asked with checked facts.' : 'Nothing here yet.'}</p>
          ) : (
            <ul className={st.rows}>
              {data.data.clusters.map((cl) => (
                <li key={cl.cluster} className={`${st.row} ${r.cluster}`}>
                  <div className={st.rowTop}>
                    <p className={r.sample}>{cl.sample}</p>
                    <span className={c.badge} data-state={cl.status === 'needs_review' ? 'warn' : cl.status === 'dismissed' ? 'off' : 'ok'}>{STATUS[cl.status] ?? cl.status}</span>
                  </div>
                  {cl.answer && <p className={r.given}>{cl.answer}</p>}
                  <span className={r.pills}>
                    <span className={r.pill}>asked {cl.n}×</span>
                    <span className={r.pill}>{MODE[cl.mode] ?? cl.mode}</span>
                    {cl.up > 0 && <span className={r.pill} data-tone="up">{cl.up} helpful</span>}
                    {cl.down > 0 && <span className={r.pill} data-tone="down">{cl.down} not helpful</span>}
                    {cl.minConfidence !== null && <span className={r.pill}>match {Math.round(cl.minConfidence * 100)}%</span>}
                    <span className={r.pill}>{ago(cl.last)} ago</span>
                    <button type="button" className={ws.linkBtn} aria-expanded={open === cl.cluster} onClick={() => setOpen(open === cl.cluster ? null : cl.cluster)}>{open === cl.cluster ? 'Close' : 'Open'}</button>
                  </span>
                  {open === cl.cluster && <ClusterDetail c={cl} onDone={done} />}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <p className={r.note}>How NHR learns: an approved answer outranks the built-in facts for matching questions; every helpful or not helpful rating moves the cited items up or down; disliked and unmatched questions come back here. The export contains approved answers and well-rated replies from students who allowed it, in chat format for fine-tuning a UTM-focused model.</p>
    </>
  )
}

export function AskReviewScreen() {
  return <StaffShell>{(me) => <Review me={me} />}</StaffShell>
}
