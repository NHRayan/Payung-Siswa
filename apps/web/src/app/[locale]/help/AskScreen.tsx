// Author: Nahid Hasan Rayan (NHR)
'use client'
// Ask NHR: a conversation grounded in verified facts. Direct questions are answered at once from
// checked facts and approved answers; questions that need an explanation go to the AI. The last
// few turns travel with each question so follow-ups make sense. With no connection the page runs
// the offline engine itself. The thread stays on this phone; what NHR remembers on the server is
// the student's choice.
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { ArrowUp, BookOpenCheck, BrainCircuit, ExternalLink, ShieldCheck, Sparkles, ThumbsDown, ThumbsUp, Trash2, UserRound, WifiOff, Phone, X } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { Sheet } from '@/components/Sheet'
import { NightLayers } from '@/components/ui/night-field'
import { useStore } from '@/lib/useStore'
import { useToday } from '@/lib/useToday'
import { answerOffline } from '@/lib/nhr/offline'
import { BASE_ITEMS } from '@/lib/nhr/knowledge'
import { act } from '@/lib/usage'
import type { Citation, HistoryTurn, NhrReply, PlanSummary } from '@/lib/nhr/types'
import s from '@/styles/ask.module.css'

type Turn = { q: string; r: NhrReply; vote?: 'up' | 'down'; why?: boolean }
const THREAD_KEY = 'payung-nhr-thread'
const ASKED_KEY = 'payung-nhr-memory-asked'
type Reason = 'wrong' | 'unclear' | 'missing'
interface MemoryState { remember: boolean; improve: boolean; memory: { topics: string[]; goals: { text: string; at: string }[]; lastQuestion: string | null } | null }

/** The last three turns, trimmed, so the server can read follow-ups like "and how much is it?". */
function historyOf(thread: Turn[]): HistoryTurn[] {
  return thread.slice(-3).map((x) => ({ q: x.q.slice(0, 500), a: x.r.answer.slice(0, 600), intents: (x.r.intents ?? []).slice(0, 8) }))
}

function loadThread(): Turn[] {
  try { return JSON.parse(window.localStorage.getItem(THREAD_KEY) ?? '[]') as Turn[] } catch { return [] }
}
function saveThread(t: Turn[]) {
  try { window.localStorage.setItem(THREAD_KEY, JSON.stringify(t.slice(-30))) } catch { /* best effort */ }
}

export function AskScreen() {
  const t = useTranslations('ask')
  const locale = useLocale()
  const params = useSearchParams()
  const store = useStore()
  const today = useToday()
  const [thread, setThread] = useState<Turn[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [source, setSource] = useState<Citation | null>(null)
  const [handoff, setHandoff] = useState<string | null>(null)
  const [mem, setMem] = useState<MemoryState | null>(null)
  const [askMemory, setAskMemory] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const plan: PlanSummary | null = useMemo(() => {
    const pass = store.obligations.find((o) => o.type === 'student_pass')
    return pass ? { expiry: pass.expiry, done: store.renewalDone, today } : null
  }, [store.obligations, store.renewalDone, today])

  const prompts = useMemo(() => (plan
    ? [t('prompts.myDates'), t('prompts.bring'), t('prompts.fees'), t('prompts.travel'), t('prompts.letters'), t('prompts.sick'), t('prompts.app')]
    : [t('prompts.when'), t('prompts.bring'), t('prompts.fees'), t('prompts.letters'), t('prompts.sick'), t('prompts.passportBack'), t('prompts.app')]), [plan, t])

  useEffect(() => { setThread(loadThread()) }, [])
  useEffect(() => {
    fetch('/api/v1/assistant/memory').then((r) => (r.ok ? r.json() : null)).then((m: MemoryState | null) => {
      if (!m) return
      setMem(m)
      let asked = true
      try { asked = window.localStorage.getItem(ASKED_KEY) === '1' } catch { /* private mode */ }
      setAskMemory(!m.remember && !asked)
    }).catch(() => undefined)
  }, [])

  async function chooseMemory(remember: boolean) {
    setAskMemory(false)
    try { window.localStorage.setItem(ASKED_KEY, '1') } catch { /* private mode */ }
    if (!remember) return
    const r = await fetch('/api/v1/assistant/memory', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ remember: true }) }).catch(() => null)
    if (r?.ok) setMem((m) => (m ? { ...m, remember: true } : m))
  }

  async function forgetGoal(text: string) {
    await fetch(`/api/v1/assistant/memory?goal=${encodeURIComponent(text)}`, { method: 'DELETE' }).catch(() => undefined)
    setMem((m) => (m?.memory ? { ...m, memory: { ...m.memory, goals: m.memory.goals.filter((g) => g.text !== text) } } : m))
  }
  useEffect(() => {
    const q = params.get('q')
    if (q) { setInput(q.slice(0, 500)); inputRef.current?.focus() }
  }, [params])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [thread.length, busy])

  const ask = useCallback(async (raw: string) => {
    const question = raw.trim()
    if (question.length < 2 || busy) return
    setBusy(true)
    setInput('')
    let reply: NhrReply
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) throw new Error('offline')
      act('ask_sent')
      const res = await fetch('/api/v1/assistant/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, locale, plan, history: historyOf(thread) }) })
      if (!res.ok) throw new Error(String(res.status))
      reply = (await res.json()) as NhrReply
    } catch {
      reply = answerOffline({ question, plan, history: historyOf(thread) }, 'offline')
    }
    setThread((prev) => {
      const next = [...prev, { q: question, r: reply }]
      saveThread(next)
      return next
    })
    setBusy(false)
  }, [busy, locale, plan, thread])

  // Thumbs up is sent at once. Thumbs down first asks what was wrong (one tap), then sends.
  function vote(i: number, v: 'up' | 'down', reason?: Reason) {
    setThread((prev) => {
      const turn = prev[i]
      if (!turn || turn.vote) return prev
      if (v === 'down' && !reason && !turn.why) return prev.map((x, k) => (k === i ? { ...x, why: true } : x))
      fetch('/api/v1/assistant/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ replyId: turn.r.id, helpful: v === 'up', reason, locale }) }).catch(() => undefined)
      const next = prev.map((x, k) => (k === i ? { ...x, vote: v, why: false } : x))
      saveThread(next)
      return next
    })
  }

  function clear() {
    setThread([])
    try { window.localStorage.removeItem(THREAD_KEY) } catch { /* already gone */ }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    void ask(input)
  }

  return (
    <div className={s.page}>
      <header className={s.hero}>
        <NightLayers />
        <div className={s.heroInner}>
          <span className={s.kicker}><Sparkles size={14} strokeWidth={2} aria-hidden="true" />{t('kicker')}</span>
          <h1 className={s.title}>{t.rich('title', { em: (c) => <em>{c}</em> })}</h1>
          <p className={s.lead}>{t('lead')}</p>
          <ul className={s.promises}>
            <li><ShieldCheck size={15} strokeWidth={1.75} aria-hidden="true" />{t('promise.private')}</li>
            <li><BookOpenCheck size={15} strokeWidth={1.75} aria-hidden="true" />{t('promise.sources', { n: BASE_ITEMS.length })}</li>
            <li><WifiOff size={15} strokeWidth={1.75} aria-hidden="true" />{t('promise.offline')}</li>
          </ul>
        </div>
      </header>

      <section className={s.thread} aria-live="polite" aria-busy={busy}>
        {askMemory && (
          <div className={s.memoryCard} role="region" aria-labelledby="nhr-mem-t">
            <BrainCircuit size={20} aria-hidden="true" />
            <div>
              <p id="nhr-mem-t" className={s.emptyTitle}>{t('memory.title')}</p>
              <p className={s.memoryBody}>{t('memory.body')}</p>
              <div className={s.actions}>
                <button type="button" className={s.primary} onClick={() => void chooseMemory(true)}>{t('memory.yes')}</button>
                <button type="button" className={s.action} onClick={() => void chooseMemory(false)}>{t('memory.no')}</button>
              </div>
            </div>
          </div>
        )}

        {thread.length === 0 && !busy && mem?.remember && mem.memory && (mem.memory.goals.length > 0 || mem.memory.lastQuestion) && (
          <div className={s.memoryCard}>
            <BrainCircuit size={20} aria-hidden="true" />
            <div>
              <p className={s.emptyTitle}>{t('memory.welcome')}</p>
              {mem.memory.lastQuestion && <p className={s.memoryBody}>{t('memory.last', { q: mem.memory.lastQuestion })}</p>}
              <div className={s.suggest}>
                {mem.memory.goals.slice(-3).map((g) => (
                  <span key={g.text} className={s.goal}>
                    <button type="button" className={s.prompt} onClick={() => void ask(t('memory.plan', { goal: g.text }))}>{g.text}</button>
                    <button type="button" className={s.goalX} aria-label={`${t('memory.forget')}: ${g.text}`} onClick={() => void forgetGoal(g.text)}><X size={14} aria-hidden="true" /></button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {thread.length === 0 && !busy && (
          <div className={s.empty}>
            <p className={s.emptyTitle}>{plan ? t('emptyPlan') : t('emptyNoPlan')}</p>
            <div className={s.prompts}>
              {prompts.map((p) => <button key={p} type="button" className={s.prompt} onClick={() => void ask(p)}>{p}</button>)}
            </div>
            {!plan && <Link href="/documents" className={s.addDate}>{t('addDate')}</Link>}
          </div>
        )}

        {thread.map((turn, i) => (
          <article key={turn.r.id + i} className={s.turn}>
            <p className={s.you}>{turn.q}</p>
            <div className={s.answer}>
              <div className={s.answerHead}>
                <span className={s.avatar} aria-hidden="true">N</span>
                <span className={s.mode} data-mode={turn.r.mode}>{turn.r.mode === 'ai' ? t('modeAi') : turn.r.mode === 'faq' ? t('modeFaq') : t('modeOffline')}</span>
                {turn.r.answer_status !== 'supported' && <span className={s.status} data-status={turn.r.answer_status}>{t(`status.${turn.r.answer_status}`)}</span>}
              </div>
              <p className={s.text}>{turn.r.answer}</p>
              {turn.r.uncertainty && <p className={s.uncertain}>{turn.r.uncertainty}</p>}
              {turn.r.citations.length > 0 && (
                <div className={s.sources}>
                  <span className={s.sourcesLabel}>{t('sources')}</span>
                  {turn.r.citations.map((c) => <button key={c.id} type="button" className={s.chip} onClick={() => setSource(c)}>{c.title}</button>)}
                </div>
              )}
              {turn.r.next_actions.length > 0 && (
                <div className={s.actions}>
                  {turn.r.next_actions.map((a) => a.href.startsWith('/')
                    ? <Link key={a.href} href={a.href as '/plan'} className={s.action}>{a.label}</Link>
                    : <a key={a.href} href={a.href} target="_blank" rel="noopener noreferrer" className={s.action}>{a.label}<ExternalLink size={13} aria-hidden="true" /></a>)}
                </div>
              )}
              {i === thread.length - 1 && !busy && (turn.r.suggestions?.length ?? 0) > 0 && (
                <div className={s.suggest} aria-label={t('next')}>
                  <span className={s.sourcesLabel}>{t('next')}</span>
                  {turn.r.suggestions!.map((q) => <button key={q} type="button" className={s.suggestChip} onClick={() => void ask(q)}>{q}</button>)}
                </div>
              )}
              {turn.why && (
                <div className={s.suggest} role="group" aria-label={t('why')}>
                  <span className={s.sourcesLabel}>{t('why')}</span>
                  {(['wrong', 'unclear', 'missing'] as const).map((r) => <button key={r} type="button" className={s.suggestChip} onClick={() => vote(i, 'down', r)}>{t(`reasons.${r}`)}</button>)}
                </div>
              )}
              <div className={s.foot}>
                <span className={s.helped}>{turn.vote ? t('thanks') : t('helped')}</span>
                <button type="button" className={s.vote} aria-pressed={turn.vote === 'up'} disabled={Boolean(turn.vote)} onClick={() => vote(i, 'up')} aria-label={t('yes')}><ThumbsUp size={16} aria-hidden="true" /></button>
                <button type="button" className={s.vote} aria-pressed={turn.vote === 'down'} disabled={Boolean(turn.vote) || turn.why} onClick={() => vote(i, 'down')} aria-label={t('no')}><ThumbsDown size={16} aria-hidden="true" /></button>
                <button type="button" className={`${s.person} ${turn.r.requires_human || turn.vote === 'down' ? s.personStrong : ''}`} onClick={() => setHandoff(turn.q)}>
                  <UserRound size={16} aria-hidden="true" />{t('askPerson')}
                </button>
              </div>
            </div>
          </article>
        ))}

        {busy && (
          <div className={s.answer} aria-label={t('thinking')}>
            <div className={s.answerHead}><span className={s.avatar} aria-hidden="true">N</span><span className={s.dots}><i /><i /><i /></span></div>
          </div>
        )}
      </section>

      <form className={s.composer} onSubmit={submit}>
        <label htmlFor="ask-input" className="sr-only">{t('placeholder')}</label>
        <textarea id="ask-input" ref={inputRef} className={s.input} rows={1} maxLength={500} placeholder={t('placeholder')} value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void ask(input) } }} />
        <button type="submit" className={s.send} disabled={busy || input.trim().length < 2} aria-label={t('send')}><ArrowUp size={20} strokeWidth={2.25} aria-hidden="true" /></button>
      </form>
      <div className={s.below}>
        <p className={s.disclaimer}>{t('disclaimer')}</p>
        <div className={s.belowActions}>
          <a href="tel:999" className={s.sos}><Phone size={14} aria-hidden="true" />{t('emergency')}</a>
          {thread.length > 0 && <button type="button" className={s.clear} onClick={clear}><Trash2 size={14} aria-hidden="true" />{t('clear')}</button>}
        </div>
      </div>
      <div ref={endRef} />

      <Sheet open={Boolean(source)} onClose={() => setSource(null)} title={source?.title ?? ''} variant="drawer">
        {source && (
          <div className={s.sourceBody}>
            <span className={s.verified}><ShieldCheck size={14} aria-hidden="true" />{t('verifiedFact')}</span>
            <p className={s.sourceText}>{source.text}</p>
            {source.url && <a className={s.action} href={source.url} target="_blank" rel="noopener noreferrer">{t('openSource')}<ExternalLink size={13} aria-hidden="true" /></a>}
          </div>
        )}
      </Sheet>

      <Sheet open={handoff !== null} onClose={() => setHandoff(null)} title={t('handoff.title')} variant="center">
        {handoff !== null && (
          <div className={s.sourceBody}>
            <p className={s.sourceText}>{t('handoff.lead')}</p>
            <blockquote className={s.quote}>{handoff}</blockquote>
            <p className={s.disclaimer}>{t('handoff.note')}</p>
            <Link href={{ pathname: '/requests/new', query: { ask: handoff } }} className={s.primary} onClick={() => setHandoff(null)}>{t('handoff.go')}</Link>
          </div>
        )}
      </Sheet>
    </div>
  )
}
