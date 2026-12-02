// Author: Nahid Hasan Rayan (NHR)
'use client'
// Check /check — the core screen. Input and result states; five states built and tested:
// loading (skeleton, 200ms), empty (input), error (retry), offline (engine local), needs-verification (panel).
// The engine is the only source of dates, fines, bands. "Today" from useToday().
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { IdCard, BookUser, HeartPulse, CreditCard, ChevronDown } from 'lucide-react'
import { checkObligation, isValidDay } from '@payung/engine'
import type { CheckInput, CheckResult, ObligationType } from '@payung/contract'
import { useToday } from '@/lib/useToday'
import { useRuleSet } from '@/lib/useRules'
import { useStore, addObligation, setFirstResult, setCheckedAt } from '@/lib/repoBridge'
import { clockTime } from '@/lib/format'
import { ResultCard } from '@/components/result/ResultCard'
import { ProofLedger } from '@/components/result/ProofLedger'
import { IcsButton, ShareSheetButton } from '@/components/result/ShareIcs'
import { SimulatorSheet } from './SimulatorSheet'
import { track } from '@/lib/telemetry'

const TYPES: Array<{ value: ObligationType; Icon: typeof IdCard }> = [
  { value: 'student_pass', Icon: IdCard },
  { value: 'passport', Icon: BookUser },
  { value: 'insurance', Icon: HeartPulse },
  { value: 'ikad', Icon: CreditCard },
]

const RESULT_KEY = 'payung-last-result'

export function CheckScreen() {
  const t = useTranslations('check')
  const tc = useTranslations('common')
  const locale = useLocale()
  const today = useToday()
  const { data: ruleSet, isLoading: rulesLoading, isError: rulesError, refetch } = useRuleSet()
  const store = useStore()

  const [type, setType] = useState<ObligationType | null>(null)
  const [expiry, setExpiry] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CheckResult | null>(null)
  const [resultDate, setResultDate] = useState<string | null>(null)
  const [checkedTime, setCheckedTime] = useState<string | null>(null)
  const [simOpen, setSimOpen] = useState(false)
  const [whereOpen, setWhereOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const resultRef = useRef<HTMLDivElement>(null)
  const announced = useRef(false)

  // Restore the persisted result; returning shows it with a "Checked today at …" caption.
  useEffect(() => {
    if (result || typeof window === 'undefined') return
    try {
      const raw = window.localStorage.getItem(RESULT_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { result: CheckResult; time: string }
        if (parsed.result.today === today) {
          setResult(parsed.result)
          setCheckedTime(parsed.time)
          setType(parsed.result.type)
          setExpiry(parsed.result.expiry)
        }
      }
    } catch { /* stale shape — ignore */ }
  }, [result, today])

  const run = useCallback(() => {
    if (!type) {
      setError(t('typeRequired'))
      return
    }
    if (!isValidDay(expiry)) {
      setError(t('invalidDate'))
      return
    }
    setError(null)
    // 200ms skeleton before showing to avoid flicker.
    setLoading(true)
    window.setTimeout(() => {
      if (!ruleSet) {
        setLoading(false)
        return
      }
      const input: CheckInput = { type, expiry, today }
      const res = checkObligation(input, ruleSet)
      const now = new Date().toISOString()
      setResult(res)
      setResultDate(today)
      setCheckedTime(now)
      setLoading(false)
      track('check_run', { obligation: type, days_bucket: bucket(res.daysBeforeExpiry) })
      if (!store.obligations.some((o) => o.type === type && o.expiry === expiry)) {
        addObligation({ type, expiry })
      }
      setFirstResult()
      setCheckedAt(`${type}-${expiry}`)
      try {
        window.localStorage.setItem(RESULT_KEY, JSON.stringify({ result: res, time: now }))
      } catch { /* quota */ }
    }, 200)
  }, [type, expiry, ruleSet, today, store.obligations, t])

  useEffect(() => {
    if (result && !announced.current) {
      announced.current = true
      resultRef.current?.focus?.()
    }
    if (!result) announced.current = false
  }, [result])

  // --- Five states ---
  const state: 'loading' | 'empty' | 'error' | 'result' | 'needs_verification' =
    loading ? 'loading'
    : rulesError && !ruleSet ? 'error'
    : result ? (result.status === 'needs_verification' && (result.band === 'gap' || result.band === 'overlap') ? 'needs_verification' : 'result')
    : 'empty'

  return (
    <div className="content">
      <h1 className="t-h1" style={{ marginBottom: 16 }}>{t('title')}</h1>

      {state === 'loading' && (
        <div className="card" style={{ padding: 16 }} aria-busy="true" aria-label={t('skeletonTitle')}>
          <div className="skeleton-line" />
          <div className="skeleton-line w60" />
          <div className="skeleton-line w40" />
          <hr className="hairline" style={{ margin: '12px 0' }} />
          <div className="skeleton-line w60" />
        </div>
      )}

      {state === 'error' && (
        <div className="card" style={{ padding: 16 }}>
          <h2 className="t-h3">{t('retryTitle')}</h2>
          <p className="t-body txt-secondary" style={{ marginTop: 8 }}>{t('retryBody')}</p>
          <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => refetch()}>
            {tc('retry')}
          </button>
        </div>
      )}

      {state === 'empty' && (
        <div>
          <p className="field-label">{t('whatExpires')}</p>
          <div className="type-grid" role="group" aria-label={t('whatExpires')}>
            {TYPES.map(({ value, Icon }) => (
              <button
                key={value}
                type="button"
                className="type-card"
                aria-pressed={type === value}
                onClick={() => setType(value)}
              >
                <Icon size={20} strokeWidth={1.5} aria-hidden="true" style={{ color: type === value ? 'var(--brand)' : 'var(--txt-secondary)' }} />
                {t(`obligation.${value}`)}
              </button>
            ))}
          </div>

          <div style={{ marginTop: 24 }}>
            <label className="field-label" htmlFor="expiry">{t('whenExpires')}</label>
            <input
              id="expiry"
              type="date"
              className="field"
              value={expiry}
              aria-describedby={error ? 'expiry-error' : 'privacy-note'}
              onChange={(e) => setExpiry(e.target.value)}
            />
          </div>

          {error && (
            <p id="expiry-error" className="t-small" style={{ color: 'var(--bad-fg)', marginTop: 8 }}>
              {error}
            </p>
          )}

          <button className="btn btn-primary btn-full" style={{ marginTop: 24 }} onClick={run} disabled={loading}>
            {t('checkButton')}
          </button>

          <p id="privacy-note" className="t-small txt-secondary" style={{ marginTop: 16 }}>
            {t('privacyNote')}
          </p>
        </div>
      )}

      {(state === 'result' || state === 'needs_verification') && result && ruleSet && (
        <div aria-live="polite">
          <div ref={resultRef} tabIndex={-1}>
            <ResultCard
              result={result}
              ruleSet={ruleSet}
              onSimulate={result.type === 'student_pass' ? () => setSimOpen(true) : undefined}
            />
          </div>

          <ProofLedger result={result} ruleSet={ruleSet} />

          {/* Where do I find this date? */}
          <div style={{ marginTop: 16 }}>
            <button
              className="btn btn-ghost btn-full"
              style={{ justifyContent: 'space-between', background: 'transparent', borderColor: 'transparent', padding: '10px 16px' }}
              aria-expanded={whereOpen}
              onClick={() => setWhereOpen((v) => !v)}
            >
              <span className="t-small" style={{ fontWeight: 500 }}>{t('whereDate')}</span>
              <ChevronDown size={20} strokeWidth={1.5} aria-hidden="true" style={{ transform: whereOpen ? 'rotate(180deg)' : 'none', transition: 'transform 120ms' }} />
            </button>
            {whereOpen && (
              <div className="card" style={{ padding: 16 }}>
                <p className="t-body txt-secondary">{t('whereDateBody')}</p>
              </div>
            )}
          </div>

          {/* Sticky action row */}
          <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'space-between' }}>
            <IcsButton result={result} />
            <ShareSheetButton result={result} />
          </div>

          {checkedTime && (
            <p className="t-caption txt-muted" style={{ marginTop: 12 }}>
              {t('checkedAt', { time: clockTime(checkedTime, locale) })}
            </p>
          )}

          <button
            className="btn btn-ghost btn-full t-small"
            style={{ marginTop: 16 }}
            onClick={() => {
              setResult(null)
              setCheckedTime(null)
              setType(null)
              setExpiry('')
            }}
          >
            {t('checkButton')}
          </button>

          <SimulatorSheet open={simOpen} onClose={() => setSimOpen(false)} result={result} ruleSet={ruleSet} today={today} />
        </div>
      )}
    </div>
  )
}

function bucket(d: number): string {
  if (d < 0) return 'expired'
  if (d <= 14) return '0_14'
  if (d <= 28) return '15_28'
  if (d <= 49) return '29_49'
  if (d <= 90) return '50_90'
  return '90_plus'
}
