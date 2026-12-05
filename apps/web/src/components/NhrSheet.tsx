// Author: Nahid Hasan Rayan (NHR)
'use client'
// NHR lite sheet: full-screen sheet on phone, right drawer at 1024px+. Runs entirely client-side
// from /assistant/knowledge — no model, no network on ask, works offline.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Trash2, Send } from 'lucide-react'
import { matchKnowledge } from '@/lib/assistant'
import { api } from '@/lib/api'
import { useRouter } from '@/i18n/navigation'
import { Sheet } from './Sheet'
import { RuleChip } from './Pills'

export interface NhrContext {
  type: string
  expiry: string
  applyBy: string | null
  daysBeforeExpiry: number
}

interface NhrApi {
  /** Opens the assistant; a question, if given, is placed in the input for the student to send. */
  open: (context: NhrContext | null, question?: string) => void
}

const NhrContextCtx = createContext<NhrApi>({ open: () => {} })

export function useNhr(): NhrApi {
  return useContext(NhrContextCtx)
}

interface Turn {
  role: 'you' | 'nhr'
  text: string
  verified: boolean
  sources: Array<{ title: string; url: string | null }>
  options: Array<{ label: string; target: string }>
}

const HISTORY_KEY = 'payung-nhr-history'

export function NhrProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('nhr')
  const tc = useTranslations('common')
  const locale = useLocale()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [ctx, setCtx] = useState<NhrContext | null>(null)
  const [input, setInput] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [confirmClear, setConfirmClear] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const answerRef = useRef<HTMLDivElement>(null)

  const pack = useQuery({
    queryKey: ['knowledge'],
    queryFn: () => api.knowledge(),
    staleTime: Infinity,
  })

  useEffect(() => {
    if (!open) return
    try {
      const raw = window.localStorage.getItem(HISTORY_KEY)
      if (raw && turns.length === 0) setTurns(JSON.parse(raw))
    } catch { /* fresh conversation */ }
  }, [open, turns.length])

  const persist = useCallback((next: Turn[]) => {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next.slice(-20)))
    } catch { /* history is best-effort */ }
  }, [])

  const openSheet = useCallback((context: NhrContext | null, question?: string) => {
    setCtx(context)
    if (question) setInput(question)
    setOpen(true)
  }, [])

  const nhrApi = useMemo(() => ({ open: openSheet }), [openSheet])

  const ask = useCallback(() => {
    const q = input.trim()
    if (!q || !pack.data) return
    const reply = matchKnowledge(q, pack.data, locale as 'en', ctx ? { context: ctx } : {})
    const next: Turn[] = [...turns, { role: 'you', text: q, verified: true, sources: [], options: [] }, {
      role: 'nhr',
      text: reply.answer,
      verified: reply.verified,
      sources: reply.sources,
      options: reply.options ?? [],
    }]
    setTurns(next)
    persist(next)
    setInput('')
    // 300ms skeleton: matchKnowledge is instant, so simulate the delay budget only for typing feel.
    setTimeout(() => {
      answerRef.current?.focus?.()
    }, 50)
  }, [input, pack.data, locale, ctx, turns, persist])

  if (typeof window !== 'undefined' && open) {
    // Load once per open.
  }

  return (
    <NhrContextCtx.Provider value={nhrApi}>
      {children}
      <Sheet open={open} onClose={() => setOpen(false)} title={t('title')} variant="drawer">
        <p className="t-caption txt-secondary" style={{ marginBottom: 16 }}>
          {t('disclosure')}
        </p>

        <div ref={answerRef} aria-live="polite" tabIndex={-1} style={{ marginBottom: 16 }}>
          {turns.map((turn, i) => (
            <div key={i} className="nhr-msg">
              <span className="nhr-role">{turn.role === 'you' ? t('you') : t('nhrLabel')}</span>
              <div>
                <p className="t-body">{turn.text}</p>
                {turn.role === 'nhr' && !turn.verified && (
                  <div className="hatch-bg" style={{ borderRadius: 6, padding: '8px 12px', margin: '8px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="hatch-chip" aria-hidden="true" />
                    <span className="t-small" style={{ color: 'var(--warn-fg)' }}>{t('needsVerificationLabel')}</span>
                  </div>
                )}
                {turn.role === 'nhr' && turn.sources.length > 0 && (
                  <p className="t-small txt-muted" style={{ marginTop: 4 }}>
                    {t('sources')}{' '}
                    {turn.sources.map((s, j) => (
                      <span key={j}>
                        {j > 0 && ', '}
                        {s.url ? (
                          <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--brand)' }}>
                            <RuleChip id={s.title} />
                          </a>
                        ) : (
                          <RuleChip id={s.title} />
                        )}
                      </span>
                    ))}
                  </p>
                )}
                {turn.role === 'nhr' && turn.options.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                    {turn.options.map((o, j) => (
                      <button key={j} className="btn btn-secondary t-small" onClick={() => router.push(o.target)}>
                        {o.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {pack.isLoading && turns.length === 0 && (
            <div aria-label={t('thinking')}>
              <div className="skeleton-line" />
              <div className="skeleton-line w60" />
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', borderTop: '1px solid var(--otl-subtle)', paddingTop: 12 }}>
          <textarea
            ref={inputRef}
            className="field"
            rows={2}
            maxLength={500}
            placeholder={t('inputPlaceholder')}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                ask()
              }
            }}
            aria-label={t('inputPlaceholder')}
          />
          <button className="btn btn-primary" style={{ width: 48, padding: 0 }} onClick={ask} disabled={!input.trim()} aria-label={t('send')}>
            <Send size={18} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <p className="t-small txt-muted" style={{ marginTop: 8 }}>
          {t('tryTitle')} {t('prompts.when')} · {t('prompts.fine')}
        </p>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, borderTop: '1px solid var(--otl-subtle)', paddingTop: 12 }}>
          <p className="t-caption txt-muted">{tc('disclaimer')}</p>
          <button className="btn btn-ghost" style={{ padding: 8 }} aria-label={t('clear')} onClick={() => setConfirmClear(true)}>
            <Trash2 size={18} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </Sheet>

      <Sheet open={confirmClear} onClose={() => setConfirmClear(false)} title={t('clearConfirmTitle')} variant="center">
        <p className="t-body txt-secondary">{t('clearConfirmBody')}</p>
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button className="btn btn-destructive" onClick={() => {
            setTurns([])
            try { window.localStorage.removeItem(HISTORY_KEY) } catch { /* already gone */ }
            setConfirmClear(false)
          }}>
            {t('clear')}
          </button>
          <button className="btn btn-ghost" onClick={() => setConfirmClear(false)}>
            {tc('cancel')}
          </button>
        </div>
      </Sheet>
    </NhrContextCtx.Provider>
  )
}
