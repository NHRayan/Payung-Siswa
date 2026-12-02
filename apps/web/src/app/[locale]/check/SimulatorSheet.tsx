// Author: Nahid Hasan Rayan (NHR)
'use client'
// Simulator (day 5): "What if I apply on …?" date scrubber → band/cost, engine-driven.
import { useMemo, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { checkObligation, addDays } from '@payung/engine'
import type { CheckResult, RuleSet } from '@payung/contract'
import { Sheet } from '@/components/Sheet'
import { longDate } from '@/lib/format'
import { BandLadder } from '@/components/result/BandLadder'

export function SimulatorSheet({
  open, onClose, result, ruleSet, today,
}: {
  open: boolean
  onClose: () => void
  result: CheckResult
  ruleSet: RuleSet
  today: string
}) {
  const t = useTranslations('check')
  const locale = useLocale()
  const [offset, setOffset] = useState(0)

  const simulated = useMemo(() => {
    // The scrubber moves "today" (the apply date), keeping the expiry fixed.
    const simToday = offset === 0 ? today : addDays(today, offset)
    return checkObligation({ type: result.type, expiry: result.expiry, today: simToday }, ruleSet)
  }, [offset, today, result.type, result.expiry, ruleSet])

  const min = -Math.max(0, result.daysBeforeExpiry)
  const max = 180

  return (
    <Sheet open={open} onClose={onClose} title={t('simulateTitle')}>
      <p className="t-small txt-secondary" style={{ marginBottom: 16 }}>{t('simulateHint')}</p>

      <label className="t-small" htmlFor="sim-slider" style={{ display: 'block', marginBottom: 8 }}>
        {t('simulateApplyOn', { date: longDate(simulated.today, locale) })}
      </label>
      <input
        id="sim-slider"
        type="range"
        min={min}
        max={max}
        value={offset}
        onChange={(e) => setOffset(Number(e.target.value))}
        style={{ width: '100%', accentColor: 'var(--brand)', minHeight: 44 }}
        aria-valuetext={longDate(simulated.today, locale)}
      />

      <div className="card" style={{ padding: 16, marginTop: 16 }}>
        <p className="t-h3" style={{ margin: 0 }}>
          {simulated.fine
            ? simulated.fine.minMyr === 0
              ? `${simulated.daysBeforeExpiry} days · RM0`
              : `${simulated.daysBeforeExpiry} days · RM${simulated.fine.minMyr}${simulated.total && simulated.total.maxMyr > simulated.total.minMyr ? `–${simulated.total.maxMyr}` : ''}`
            : `${simulated.daysBeforeExpiry} days`}
        </p>
        {simulated.total && simulated.total.maxMyr > simulated.total.minMyr && (
          <p className="t-small txt-secondary" style={{ marginTop: 4 }}>
            RM{simulated.total.minMyr.toLocaleString('en-MY')}–{simulated.total.maxMyr.toLocaleString('en-MY')}
          </p>
        )}
      </div>

      <BandLadder windows={ruleSet.fineWindows} daysBeforeExpiry={simulated.daysBeforeExpiry} />

      <button className="btn btn-ghost btn-full" style={{ marginTop: 8 }} onClick={onClose}>
        {t('simulatorReset')}
      </button>
    </Sheet>
  )
}
