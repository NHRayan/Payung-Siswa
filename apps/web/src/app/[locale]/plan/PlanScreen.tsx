// Author: Nahid Hasan Rayan (NHR)
'use client'
// Plan /plan — Today card + roadmap + Dates tab. Derived from the engine result + journey state.
import { useMemo, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { Check, Minus, Plus } from 'lucide-react'
import { checkObligation } from '@payung/engine'
import { JOURNEY_STEP_KEYS, type ObligationType, type JourneyStep } from '@payung/contract'
import { useToday } from '@/lib/useToday'
import { useRuleSet } from '@/lib/useRules'
import { useStore, updateStore } from '@/lib/repoBridge'
import { longDate, obligationDays } from '@/lib/format'
import { OwnerChip } from '@/components/Pills'
import { Sheet } from '@/components/Sheet'
import { useToast } from '@/components/Toast'
import { ResultCard } from '@/components/result/ResultCard'
import { ProofLedger } from '@/components/result/ProofLedger'

// Step ownership: S student, U UTM, E EMGS, I Immigration.
const OWNERS: Record<string, 'S' | 'U' | 'E' | 'I'> = {
  gather_documents: 'S',
  pay_fees: 'S',
  submit_application: 'U',
  emgs_processing: 'E',
  passport_hand_in: 'S',
  passport_returned: 'E',
  immigration_stamp: 'I',
  collect_pass: 'S',
  update_records: 'U',
}

export function PlanScreen() {
  const t = useTranslations('plan')
  const tl = useTranslations('check')
  const tc = useTranslations('common')
  const locale = useLocale()
  const today = useToday()
  const { data: ruleSet } = useRuleSet()
  const store = useStore()
  const [tab, setTab] = useState<'roadmap' | 'dates'>('roadmap')
  const [stepSheet, setStepSheet] = useState<string | null>(null)

  // The primary obligation for the journey: the earliest-expiring student pass, else any student pass, else the first.
  const primary = useMemo(() => {
    const passes = store.obligations.filter((o) => o.type === 'student_pass')
    const pool = passes.length ? passes : store.obligations
    return [...pool].sort((a, b) => a.expiry.localeCompare(b.expiry))[0] ?? null
  }, [store.obligations])

  const result = useMemo(
    () => (primary && ruleSet ? checkObligation({ type: primary.type as ObligationType, expiry: primary.expiry, today }, ruleSet) : null),
    [primary, ruleSet, today],
  )

  const steps: JourneyStep[] = useMemo(() => {
    if (!primary) return []
    const ob = store.obligations.find((o) => o.id === primary.id)
    const statuses = ob?.steps?.[0]
    return JOURNEY_STEP_KEYS.map((key) => ({
      key,
      status: statuses?.find((s) => s.key === key)?.status ?? 'todo',
    })) as JourneyStep[]
  }, [primary, store.obligations])

  if (!primary || !result || !ruleSet) {
    return (
      <div className="content">
        <h1 className="t-h1" style={{ marginBottom: 16 }}>{t('title')}</h1>
        <div className="card" style={{ padding: 16 }}>
          <p className="t-body" style={{ marginBottom: 8 }}>{t('startPlanBody')}</p>
          <Link href='/check' className='btn btn-primary btn-full'>{t('startPlan')}</Link>
        </div>
      </div>
    )
  }

  const currentIndex = steps.findIndex((s) => s.status === 'todo')
  const currentKey = currentIndex >= 0 ? steps[currentIndex].key : null
  const daysToApplyBy = result.applyBy ? obligationDays(result.applyBy, today) : -1
  const showTodayCard = true

  const toggleStep = (key: string) => {
    // Optimistic update with rollback: updateStore is synchronous on localStorage.
    const ob = store.obligations.find((o) => o.id === primary.id)
    const prev = ob?.steps
    const updated = (prev?.[0] ?? JOURNEY_STEP_KEYS.map((k) => ({ key: k, status: 'todo' as const }))).map((s) =>
      s.key === key ? { ...s, status: s.status === 'done' ? ('todo' as const) : ('done' as const) } : s,
    )
    const res = updateStore((s) => ({
      ...s,
      obligations: s.obligations.map((o) => (o.id === primary.id ? { ...o, steps: [updated], updatedAt: new Date().toISOString() } : o)),
    }))
    if (!res.ok) {
      // Rollback is implicit: nothing was written.
      toastLater()
    }
  }

  const toast = useToast()
  function toastLater() {
    toast.show({ message: tc('retry'), error: true })
  }

  return (
    <div className="content">
      <h1 className="t-h1" style={{ marginBottom: 16 }}>{t('title')}</h1>

      {/* Today card — one step, one owner, no noise. */}
      <div className="card" style={{ padding: 16, marginBottom: 16 }}>
        <p className="t-kicker">{t('today', { date: longDate(today, locale) })}</p>
        {currentKey && currentIndex < 2 ? (
          <>
            <h2 className="t-h3" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '12px 0 8px' }}>
              <OwnerChip owner={OWNERS[currentKey]} />
              {t(`step.${currentKey}`)}
            </h2>
            <p className="t-body txt-secondary" style={{ marginBottom: 12 }}>
              {result.applyBy
                ? t('nextApplyBy', { date: longDate(result.applyBy, locale), days: Math.max(0, daysToApplyBy) })
                : t('safeToWaitBody')}
            </p>
            <button className="btn btn-secondary" onClick={() => setStepSheet(currentKey)}>{t('markDone')}</button>
          </>
        ) : (
          <>
            <h2 className="t-h3" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '12px 0 8px' }}>
              <Check size={20} strokeWidth={1.5} aria-hidden="true" style={{ color: 'var(--ok-fg)' }} />
              {t('safeToWait')}
            </h2>
            <p className="t-body txt-secondary">{t('safeToWaitBody')}</p>
          </>
        )}
      </div>

      <div className="segmented" role="tablist" style={{ marginBottom: 16 }}>
        <button role="tab" aria-selected={tab === 'roadmap'} onClick={() => setTab('roadmap')}>{t('roadmapTab')}</button>
        <button role="tab" aria-selected={tab === 'dates'} onClick={() => setTab('dates')}>{t('datesTab')}</button>
      </div>

      {tab === 'roadmap' ? (
        <div className="card" style={{ padding: 0 }}>
          {steps.map((step, i) => {
            const current = step.key === currentKey
            return (
              <button
                key={step.key}
                className={`step-row${current ? ' step-current' : ''}`}
                style={{ width: '100%', background: 'transparent', border: 'none', textAlign: 'start', cursor: 'pointer', fontFamily: 'inherit', color: 'inherit' }}
                onClick={() => setStepSheet(step.key)}
                aria-current={current ? 'step' : undefined}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 28 }}>
                  {step.status === 'done' ? (
                    <Check size={20} strokeWidth={1.5} aria-hidden="true" style={{ color: 'var(--ok-fg)' }} />
                  ) : (
                    <OwnerChip owner={OWNERS[step.key]} outlined={step.key !== currentKey} />
                  )}
                </span>
                <span style={{ flex: 1 }}>
                  <span className={`t-body${step.status === 'done' ? ' step-done-title' : ''}`} style={{ display: 'block', fontWeight: current ? 500 : 400 }}>
                    {t(`step.${step.key}`)}
                  </span>
                  {current && result.applyBy && i === currentIndex && (
                    <span className="t-caption txt-muted" style={{ display: 'block', marginTop: 2 }}>
                      {t('deadline', { date: longDate(result.applyBy, locale) })}
                    </span>
                  )}
                  {step.status === 'todo' && result.applyBy && i < currentIndex && (
                    <span className="t-caption" style={{ display: 'block', marginTop: 2, color: 'var(--warn-fg)' }}>
                      {t('dwellWarning')}
                    </span>
                  )}
                </span>
              </button>
            )
          })}

          {/* EMGS progress stepper */}
          {steps[3]?.status !== 'done' && (
            <EmgsStep primaryId={primary.id} />
          )}
        </div>
      ) : (
        <DatesTab />
      )}

      <StepSheet stepKey={stepSheet} onClose={() => setStepSheet(null)} onToggle={toggleStep} steps={steps} />
    </div>
  )
}

function EmgsStep({ primaryId }: { primaryId: string }) {
  const t = useTranslations('plan')
  const store = useStore()
  const toast = useToast()
  const ob = store.obligations.find((o) => o.id === primaryId)
  const pct = ob?.journey?.emgsPercent ?? 0

  const setPct = (v: number) => {
    const clamped = Math.max(0, Math.min(100, v))
    updateStore((s) => ({
      ...s,
      obligations: s.obligations.map((o) => (o.id === primaryId ? { ...o, journey: { ...o.journey, emgsPercent: clamped } } : o)),
    }))
    if (clamped === 50 || clamped === 90) toast.show({ message: t('handinWidget', { reached1: t('handinReached'), reached2: t('handinNotReached') }) })
  }

  const reached50 = pct >= 50
  const reached90 = pct >= 90

  return (
    <div className="step-row" style={{ display: 'block' }}>
      <p className="t-body" style={{ fontWeight: 500, marginBottom: 8 }}>{t('emgsProgress')}</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <button className="btn btn-ghost" style={{ width: 44, padding: 0 }} aria-label="−" onClick={() => setPct(pct - 10)}>
          <Minus size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>
        <span className="t-mono" style={{ fontSize: 18, minWidth: 56, textAlign: 'center' }}>{pct}%</span>
        <button className="btn btn-ghost" style={{ width: 44, padding: 0 }} aria-label="+" onClick={() => setPct(pct + 10)}>
          <Plus size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
      {/* Dual-threshold widget — never a single verdict. */}
      <p className="t-small txt-secondary" style={{ marginTop: 8 }}>
        {t('handinWidget', {
          reached1: `${reached50 ? '50% ✓' : '50% ✗'}`,
          reached2: `${reached90 ? '90% ✓' : '90% ✗'}`,
        })}
      </p>
    </div>
  )
}

function DatesTab() {
  const t = useTranslations('plan')
  const tl = useTranslations('check')
  const locale = useLocale()
  const today = useToday()
  const { data: ruleSet } = useRuleSet()
  const store = useStore()

  return (
    <div>
      {store.obligations.length >= 18 && (
        <p className="t-caption txt-muted" style={{ marginBottom: 8 }}>{t('capNotice')}</p>
      )}
      {store.obligations.map((ob) => {
        const result = ruleSet ? checkObligation({ type: ob.type, expiry: ob.expiry, today }, ruleSet) : null
        return (
          <div key={ob.id} className="card" style={{ padding: 16, marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <span className="t-h3">{tl(`obligation.${ob.type}`)}</span>
              <bdi dir="ltr" className="t-mono">{ob.expiry}</bdi>
            </div>
            {result && (
              <p className="t-small txt-secondary" style={{ marginTop: 4 }}>
                {result.applyBy ? `${t('deadline', { date: longDate(result.applyBy, locale) })}` : tl('pastDate')}
              </p>
            )}
          </div>
        )
      })}
      <Link href='/check' className='btn btn-secondary btn-full'>{t('addDate')}</Link>
    </div>
  )
}

function StepSheet({ stepKey, onClose, onToggle, steps }: {
  stepKey: string | null
  onClose: () => void
  onToggle: (key: string) => void
  steps: JourneyStep[]
}) {
  const t = useTranslations('plan')
  const step = steps.find((s) => s.key === stepKey)
  return (
    <Sheet open={!!stepKey} onClose={onClose} title={stepKey ? t(`step.${stepKey}`) : ''}>
      {step && (
        <>
          <p className="t-body txt-secondary" style={{ marginBottom: 16 }}>
            <OwnerChip owner={OWNERS[step.key]} />{' '}
            {t(`owner.${OWNERS[step.key]}`)} — {t('ownerExplainer', { owner: OWNERS[step.key] })}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" onClick={() => { onToggle(step.key); onClose() }}>
              {step.status === 'done' ? t('undoStep') : t('markDoneStep')}
            </button>
          </div>
        </>
      )}
    </Sheet>
  )
}
