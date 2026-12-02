// Author: Nahid Hasan Rayan (NHR)
'use client'
// Guide steps with checkboxes (44px), progress bar, persistence via kitProgress/localStorage.
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useStore, setKitProgress } from '@/lib/repoBridge'

export function GuideProgress({ kitId, steps }: {
  kitId: string
  steps: Array<{ key: string; title: string; body: string }>
}) {
  const t = useTranslations('kit')
  const tc = useTranslations('common')
  const store = useStore()
  const done = new Set(store.kitProgress[kitId] ?? [])
  const [optimistic, setOptimistic] = useState<Set<string>>(new Set())
  const effective = new Set([...done, ...optimistic])

  const toggle = (key: string) => {
    const next = new Set(effective)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setOptimistic(next)
    setKitProgress(kitId, [...next])
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <div style={{ flex: 1, height: 4, background: 'var(--bg-sunken)', borderRadius: 2, overflow: 'hidden' }}>
          <div style={{ width: `${(effective.size / steps.length) * 100}%`, height: '100%', background: 'var(--brand)' }} />
        </div>
        <span className="t-small txt-muted" style={{ whiteSpace: 'nowrap' }}>
          {t('stepsDone', { done: effective.size, total: steps.length })}
        </span>
      </div>

      {steps.map((step, i) => (
        <div key={step.key} id={step.key.replace(/_/g, '-')} className="card" style={{ display: 'flex', gap: 12, padding: 16, marginBottom: 8 }}>
          <span style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--bg-inverse)', color: 'var(--bg-canvas)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600, flex: 'none' }}>
            {i + 1}
          </span>
          <div style={{ flex: 1 }}>
            <p className="t-body" style={{ fontWeight: 500 }}>{step.title}</p>
            <p className="t-small txt-secondary" style={{ marginTop: 4 }}>{step.body}</p>
          </div>
          <button
            onClick={() => toggle(step.key)}
            aria-pressed={effective.has(step.key)}
            aria-label={effective.has(step.key) ? tc('undo') : tc('done')}
            style={{ width: 44, height: 44, flex: 'none', background: 'transparent', border: '1px solid var(--otl-default)', borderRadius: 6, cursor: 'pointer', color: effective.has(step.key) ? 'var(--ok-fg)' : 'var(--txt-muted)', fontSize: 18 }}
          >
            ✓
          </button>
        </div>
      ))}
    </div>
  )
}
