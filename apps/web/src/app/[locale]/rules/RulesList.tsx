// Author: Nahid Hasan Rayan (NHR)
'use client'
// Rules list with expandable anchored details and the conflicts section — the credibility spine.
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { RuleChip, StatusPill } from '@/components/Pills'

interface RuleRow {
  id: string
  title: string
  summary: string
  status: 'verified' | 'needs_verification'
  source: string | null
  verifiedAt: string | null
}

interface ConflictRow {
  id: string
  title: string
  affects: string[]
}

interface WindowRow {
  id: string
  band: string
  minDays: number
  maxDays: number | null
  fineMyr: number
  ruleId: string
}

export function RulesList({ rules, conflicts, windows }: { rules: RuleRow[]; conflicts: ConflictRow[]; windows: WindowRow[] }) {
  const [open, setOpen] = useState<string | null>(null)

  return (
    <div>
      {rules.map((rule) => {
        const expanded = open === rule.id
        const ruleWindows = windows.filter((w) => w.ruleId === rule.id)
        return (
          <div key={rule.id} id={`rules-${rule.id}`} className="card" style={{ padding: 0, marginBottom: 8, scrollMarginTop: 72 }}>
            <button
              className="btn btn-ghost"
              style={{ width: '100%', justifyContent: 'space-between', background: 'transparent', borderColor: 'transparent', padding: '14px 16px' }}
              aria-expanded={expanded}
              aria-controls={`rules-detail-${rule.id}`}
              onClick={() => setOpen(expanded ? null : rule.id)}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, textAlign: 'start' }}>
                <RuleChip id={rule.id} />
                <span className="t-body" style={{ fontWeight: 500 }}>{rule.title}</span>
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <StatusPill status={rule.status} />
                <ChevronDown size={20} strokeWidth={1.5} aria-hidden="true" style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 120ms' }} />
              </span>
            </button>

            {expanded && (
              <div id={`rules-detail-${rule.id}`} style={{ padding: '0 16px 16px', borderTop: '1px solid var(--otl-subtle)' }}>
                <p className="t-body txt-secondary" style={{ margin: '12px 0' }}>{rule.summary}</p>

                {ruleWindows.length > 0 && (
                  <div style={{ margin: '12px 0' }}>
                    <p className="t-kicker" style={{ marginBottom: 4 }}>Affected windows</p>
                    {ruleWindows.map((w) => (
                      <p key={w.id} className="t-small" style={{ margin: '2px 0' }}>
                        <bdi dir="ltr" className="t-mono">{w.id}</bdi> · {w.maxDays === null ? `${w.minDays}+` : `${w.minDays}–${w.maxDays}`} days · RM{w.fineMyr}
                      </p>
                    ))}
                  </div>
                )}

                {rule.source && (
                  <a href={rule.source} target="_blank" rel="noopener noreferrer" className="t-small" style={{ color: 'var(--brand)' }}>
                    Source ↗
                  </a>
                )}
                {rule.verifiedAt && (
                  <p className="t-caption txt-muted" style={{ marginTop: 8 }}>Verified {rule.verifiedAt.slice(0, 10)}</p>
                )}
              </div>
            )}
          </div>
        )
      })}

      <h2 className="t-h2" style={{ margin: '24px 0 8px' }}>Open conflicts</h2>
      <p className="t-small txt-secondary" style={{ marginBottom: 12 }}>Why we can't tell you which fine applies</p>
      {conflicts.map((c) => (
        <div key={c.id} className="card hatch-bg" style={{ padding: 16, marginBottom: 8 }}>
          <p className="t-body">{c.title}</p>
          <p className="t-caption txt-muted" style={{ marginTop: 4 }}>Affects: {c.affects.map((a) => <bdi key={a} dir="ltr" className="t-mono">{a}</bdi>).reduce<React.ReactNode[]>((acc, el, i) => (i === 0 ? [el] : [...acc, ', ', el]), [])}</p>
        </div>
      ))}
    </div>
  )
}
