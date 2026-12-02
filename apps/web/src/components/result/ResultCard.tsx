// Author: Nahid Hasan Rayan (NHR)
'use client'
// ResultCard — the single most important component. Every check result renders through it.
import { useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { AlertTriangle, OctagonAlert, XCircle, Check, ChevronDown } from 'lucide-react'
import { addDays } from '@payung/engine'
import type { CheckResult, FineWindow, RuleSet } from '@payung/contract'
import { Link } from '@/i18n/navigation'
import { longDate, money } from '@/lib/format'
import { RuleChip } from '@/components/Pills'
import { NeedsVerificationPanel } from './NeedsVerificationPanel'
import { BandLadder } from './BandLadder'
import { useNhr } from '@/components/NhrSheet'

const BAND_ICONS = {
  none: Check,
  w5_7: AlertTriangle,
  w2_4: AlertTriangle,
  w0_2: OctagonAlert,
  expired: XCircle,
  cannot_renew: XCircle,
  gap: AlertTriangle,
  overlap: AlertTriangle,
} as const

export function ResultCard({
  result, ruleSet, onSimulate,
}: {
  result: CheckResult
  ruleSet: RuleSet
  onSimulate?: () => void
}) {
  const t = useTranslations('result')
  const tc = useTranslations('common')
  const tl = useTranslations('check')
  const locale = useLocale()
  const { open: openNhr } = useNhr()
  const [ladderOpen, setLadderOpen] = useState(false)
  const [checkedDate] = useState(() => result.today)

  // Gap/overlap: no band colour at all — the card switches to the hatched needs-verification mode.
  if (result.status === 'needs_verification' && (result.band === 'gap' || result.band === 'overlap')) {
    return (
      <div className="card" style={{ padding: 16 }}>
        <NeedsVerificationPanel result={result} />
        <FooterLine result={result} checkedDate={checkedDate} ruleVersion={ruleSet.version} />
      </div>
    )
  }

  const needsVerification = result.status === 'needs_verification'
  const missedWindow = result.type === 'student_pass' && result.applyBy === null && result.daysBeforeExpiry >= 0 && result.daysBeforeExpiry <= 49

  const Icon = BAND_ICONS[result.band ?? 'none'] ?? Check
  const bandColour =
    result.band === 'none' ? 'var(--band-none)'
    : result.band === 'w5_7' ? 'var(--band-w5-7)'
    : result.band === 'w2_4' ? 'var(--band-w2-4)'
    : result.band === 'w0_2' ? 'var(--band-w0-2)'
    : result.band === 'expired' || result.band === 'cannot_renew' ? 'var(--band-expired)'
    : 'var(--txt-secondary)'

  const nextBand = findNextBand(ruleSet.fineWindows, result.daysBeforeExpiry)

  const nhrContext = {
    type: result.type,
    expiry: result.expiry,
    applyBy: result.applyBy,
    daysBeforeExpiry: result.daysBeforeExpiry,
  }

  return (
    <div className="card page-enter" style={{ padding: 16 }} aria-label={t('applyBy')}>
      {/* The highlighter swipe behind the apply-by date — the one thing a judge screenshots. */}
      {result.applyBy && !missedWindow ? (
        <div>
          <p className="t-kicker">{t('applyBy')}</p>
          <p style={{ margin: '8px 0' }}>
            <span className="highlight-swipe t-display">{longDate(result.applyBy, locale)}</span>
          </p>
          <p className="t-body txt-secondary">
            {t('daysBefore', {
              days: 50,
              type: tl(`obligation.${result.type}`),
              expiry: longDate(result.expiry, locale),
            })}
          </p>
        </div>
      ) : missedWindow ? (
        <div>
          <p className="t-kicker">{t('noFinePassed')}</p>
          <p style={{ margin: '8px 0' }}>
            <span className="highlight-swipe t-display">
              {result.fine ? `RM${result.fine.minMyr}` : 'RM0'}
            </span>
          </p>
          {nextBand && (
            <p className="t-body txt-secondary">
              {t('missedWindow', {
                date: longDate(nextBandBoundary(nextBand, result.expiry), locale),
                amount: result.fine?.minMyr ?? 0,
                total: result.total ? money(result.total) : '',
              })}
            </p>
          )}
        </div>
      ) : (
        <WindowHeader result={result} />
      )}

      <hr className="hairline" style={{ margin: '16px 0' }} />

      {/* Band row: icon + label + colour, never colour alone. Expands to the ladder. */}
      {result.band && result.band !== 'gap' && result.band !== 'overlap' && (
        <>
          <button
            className="btn btn-ghost"
            style={{ width: '100%', justifyContent: 'space-between', padding: '8px 12px', marginBottom: 8, borderColor: 'transparent', background: 'transparent', textAlign: 'start' }}
            aria-expanded={ladderOpen}
            onClick={() => setLadderOpen((v) => !v)}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, color: bandColour }}>
              <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
              <span className="t-body" style={{ fontWeight: 500, color: bandColour }}>
                {bandLabel(t, result, locale)}
              </span>
            </span>
            <ChevronDown size={20} strokeWidth={1.5} aria-hidden="true" style={{ transform: ladderOpen ? 'rotate(180deg)' : 'none', transition: 'transform 120ms' }} />
          </button>
          {result.band === 'w0_2' && result.total && (
            <p className="t-small txt-secondary" style={{ margin: '0 0 8px 42px' }}>
              {t('totalMayPay', { total: money(result.total) })}
            </p>
          )}
          {!missedWindow && nextBand && result.fine && (
            <p className="t-small txt-secondary" style={{ margin: '0 0 8px 42px' }}>
              {t('nextBand', { date: longDate(nextBandBoundary(nextBand, result.expiry), locale), amount: nextBand.fineMyr })}
            </p>
          )}
          {ladderOpen && <BandLadder windows={ruleSet.fineWindows} daysBeforeExpiry={result.daysBeforeExpiry} />}
        </>
      )}

      {/* ONE primary button per view. Deep-links to the relevant guide in the kit. */}
      <Link
        className="btn btn-primary btn-full"
        href={result.action === 'contact_office' ? '/offices/mjiit-office' : '/kit/guide-student-pass-renewal'}
      >
        {result.action === 'contact_office' ? t('contactOffice') : missedWindow ? t('applyNowShort') : t('applyNow')}
      </Link>

      <button
        className="btn btn-link t-small"
        style={{ marginTop: 4 }}
        onClick={() => openNhr(nhrContext)}
      >
        {tl('askAboutResult')}
      </button>

      {onSimulate && (
        <button className="btn btn-ghost btn-full t-small" style={{ marginTop: 8 }} onClick={onSimulate}>
          {tl('simulate')}
        </button>
      )}

      <FooterLine result={result} checkedDate={checkedDate} ruleVersion={ruleSet.version} />
    </div>
  )
}

function WindowHeader({ result }: { result: CheckResult }) {
  const t = useTranslations('result')
  const tl = useTranslations('check')
  const locale = useLocale()
  const line =
    result.type === 'passport'
      ? t(`passport.${result.window ?? 'ok'}`, { months: result.monthsRemaining ?? 0 })
      : result.type === 'insurance' || result.type === 'ikad'
        ? t(`insurance.${result.window ?? 'not_yet'}`)
        : result.type === 'medical_checkup'
          ? t(`medical.${result.window ?? 'ok'}`)
          : t(`bandRow.${result.band ?? 'none'}`)
  return (
    <div>
      <p className="t-kicker">{tl(`obligation.${result.type}`)}</p>
      <p className="t-h1" style={{ margin: '8px 0' }}>{line}</p>
      <p className="t-body txt-secondary">
        {t('daysBefore', { days: Math.abs(result.daysBeforeExpiry), type: tl(`obligation.${result.type}`), expiry: longDate(result.expiry, locale) })}
      </p>
    </div>
  )
}

function bandLabel(t: ReturnType<typeof useTranslations<'result'>>, result: CheckResult, locale: string): string {
  const band = result.band
  if (band === 'none') return t('bandRow.none')
  if (band === 'w5_7' || band === 'w2_4') return t('bandRow.w5_7', { amount: result.fine?.minMyr ?? 0 }).replace(String(result.fine?.minMyr ?? 0), String(result.fine?.minMyr ?? 0))
  if (band === 'w0_2') return t('bandRow.w0_2', { amount: result.fine?.minMyr ?? 0, compound: result.compound ? money(result.compound) : '' })
  if (band === 'expired') return t('bandRow.expired')
  if (band === 'cannot_renew') return t('bandRow.cannot_renew')
  return t('bandRow.none')
}

function FooterLine({ result, checkedDate, ruleVersion }: { result: CheckResult; checkedDate: string; ruleVersion: number }) {
  const tc = useTranslations('common')
  const locale = useLocale()
  return (
    <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--otl-subtle)' }}>
      <p className="t-caption txt-muted">
        {tc('checkedRuleSet', { version: ruleVersion, date: longDate(checkedDate, locale) })} · {tc('disclaimer')}
      </p>
    </div>
  )
}

/** Next band boundary: the window whose minDays is below today's d (closer to expiry). */
function findNextBand(windows: FineWindow[], d: number): FineWindow | null {
  const below = windows.filter((w) => w.maxDays !== null && w.maxDays < d).sort((a, b) => (a.maxDays ?? 0) - (b.maxDays ?? 0))
  return below.length ? below[below.length - 1] : null
}

/** The calendar date on which d falls into the next band: expiry minus (w.maxDays + 1) days. */
function nextBandBoundary(w: FineWindow, expiry: string): string {
  return addDays(expiry, -((w.maxDays ?? 0) + 1))
}
