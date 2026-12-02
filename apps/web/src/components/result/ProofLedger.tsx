// Author: Nahid Hasan Rayan (NHR)
'use client'
// ProofLedger — "Why this date?" Numbered ledger, hairline rows, two columns on phone.
// Collapsed to its header row inside Check; expands into numbered, sourced rows.
import { useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { ChevronDown, ExternalLink } from 'lucide-react'
import type { CheckResult, RuleSet, ProofEntry } from '@payung/contract'
import { Link } from '@/i18n/navigation'
import { longDate } from '@/lib/format'
import { RuleChip } from '@/components/Pills'

export function ProofLedger({ result, ruleSet, defaultOpen = false }: { result: CheckResult; ruleSet: RuleSet; defaultOpen?: boolean }) {
  const t = useTranslations('proof')
  const locale = useLocale()
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <button
        className="btn btn-ghost"
        style={{ width: '100%', justifyContent: 'space-between', background: 'transparent', borderColor: 'transparent', padding: '14px 16px' }}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="t-h3">{t('title')}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="t-small txt-muted">{t('facts', { count: result.proof.length })}</span>
          <ChevronDown size={20} strokeWidth={1.5} aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 120ms' }} />
        </span>
      </button>

      {open && (
        <div className="ledger" style={{ padding: '0 16px 16px' }}>
          {result.proof.map((entry, i) => (
            <LedgerRow key={i} index={i + 1} entry={entry} result={result} ruleSet={ruleSet} locale={locale} />
          ))}
          <p className="t-caption txt-muted" style={{ paddingTop: 10 }}>
            {t('checkedAt', { date: longDate(result.today, locale) })}
          </p>
        </div>
      )}
    </div>
  )
}

function LedgerRow({ index, entry, result, ruleSet, locale }: {
  index: number
  entry: ProofEntry
  result: CheckResult
  ruleSet: RuleSet
  locale: string
}) {
  const t = useTranslations('proof')
  const fact = factText(entry, result, t, locale)
  const ruleId = ruleFor(entry, result, ruleSet)
  const rule = ruleSet.rules.find((r) => r.id === ruleId)

  return (
    <div className="ledger-row">
      <span className="t-small txt-muted" style={{ display: 'block' }}>
        <bdi>{index}.</bdi> <span className="t-body">{fact}</span>
      </span>
      <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {ruleId && (
          <Link href={`/rules#rules-${ruleId}`} className="t-small" style={{ color: 'var(--brand)' }}>
            <RuleChip id={ruleId} />
          </Link>
        )}
        {rule?.source && (
          <a href={rule.source} target="_blank" rel="noopener noreferrer" className="t-small" style={{ color: 'var(--brand)', display: 'inline-flex', gap: 4, alignItems: 'center' }}>
            UTM International <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" />
          </a>
        )}
      </span>
    </div>
  )
}

function factText(entry: ProofEntry, result: CheckResult, t: ReturnType<typeof useTranslations<'proof'>>, _locale: string): string {
  const p = entry.params
  switch (entry.key) {
    case 'days_before_expiry':
      return t('rows.days_before_expiry', { d: p.d as number })
    case 'apply_by':
      return t('rows.apply_by', { days: p.days as number, expiry: longDate(p.expiry as string, _locale) })
    case 'fine_window':
      return t('rows.fine_window', { band: p.band as string, fine: p.fineMyr as number })
    case 'compound':
      return t('rows.compound', { min: (p.minMyr as number).toLocaleString('en-MY'), max: (p.maxMyr as number).toLocaleString('en-MY') })
    case 'gap':
      return t('rows.gap', { d: p.d as number })
    case 'expired':
      return t('rows.expired', { d: Math.abs(p.d as number) })
    case 'cannot_renew':
      return t('rows.cannot_renew', { limit: p.limit as number })
    case 'passport_months':
      return t('rows.passport_months', { months: p.months as number, warnBelow: p.warnBelow as number })
    case 'renewal_window':
      return t('rows.renewal_window', { fromDays: p.fromDays as number, toDays: p.toDays as number })
    default:
      return `${entry.key}`
  }
}

/** The rule a proof entry hangs on. Mirrors the engine's used-rule order per entry key. */
function ruleFor(entry: ProofEntry, result: CheckResult, ruleSet: RuleSet): string | null {
  if (entry.key === 'apply_by' || entry.key === 'days_before_expiry') {
    return result.type === 'student_pass' ? 'R01'
      : result.type === 'passport' ? 'R06'
      : result.type === 'insurance' || result.type === 'ikad' ? 'R07'
      : 'R05'
  }
  if (entry.key === 'fine_window' || entry.key === 'compound') {
    const w = ruleSet.fineWindows.find((fw) => fw.id === entry.params.id)
    return w?.ruleId ?? 'R02'
  }
  if (entry.key === 'cannot_renew' || entry.key === 'expired') return 'R08'
  if (entry.key === 'gap') return 'R02'
  return null
}
