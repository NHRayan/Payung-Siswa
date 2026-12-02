// Author: Nahid Hasan Rayan (NHR)
'use client'
// Me tab: obligations list, sign-in explainer (no wall), privacy link, settings entry.
// Everything works without an account — that reassurance is part of the design.
import { useTranslations, useLocale } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { useStore, removeObligation } from '@/lib/repoBridge'
import { useToday } from '@/lib/useToday'
import { useRuleSet } from '@/lib/useRules'
import { checkObligation } from '@payung/engine'
import type { ObligationType } from '@payung/contract'
import { longDate } from '@/lib/format'

export function MeScreen() {
  const t = useTranslations('account')
  const tl = useTranslations('check')
  const tp = useTranslations('plan')
  const locale = useLocale()
  const store = useStore()
  const today = useToday()
  const { data: ruleSet } = useRuleSet()

  return (
    <div className="content">
      <h1 className="t-h1" style={{ marginBottom: 16 }}>{t('signedOutTitle')}</h1>

      <div className="card" style={{ padding: 16 }}>
        <p className="t-body txt-secondary">{t('signedOutBody')}</p>
        <Link href='/me/sign-in' className='btn btn-secondary btn-full' style={{ marginTop: 12 }}>{t('signIn')}</Link>
      </div>

      <p className="t-h3" style={{ margin: '24px 0 8px' }}>{tp('datesTab')}</p>
      {store.obligations.length === 0 && (
        <div className="card" style={{ padding: 16 }}>
          <p className="t-body txt-secondary">{tl('privacyNote')}</p>
          <Link href='/check' className='btn btn-secondary' style={{ marginTop: 12 }}>{tl('checkButton')}</Link>
        </div>
      )}
      {store.obligations.map((ob) => {
        const result = ruleSet ? checkObligation({ type: ob.type as ObligationType, expiry: ob.expiry, today }, ruleSet) : null
        return (
          <div key={ob.id} className="card" style={{ padding: 16, marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <span className="t-body" style={{ fontWeight: 500 }}>{tl(`obligation.${ob.type}`)}</span>
              <bdi dir="ltr" className="t-mono">{ob.expiry}</bdi>
            </div>
            {result?.applyBy && (
              <p className="t-small txt-secondary" style={{ marginTop: 4 }}>
                {tp('deadline', { date: longDate(result.applyBy, locale) })}
              </p>
            )}
            <button
              className="btn btn-ghost t-small"
              style={{ marginTop: 8, color: 'var(--bad-fg)' }}
              onClick={() => removeObligation(ob.id)}
            >
              {t('deleteTitle')}
            </button>
          </div>
        )
      })}

      <p className="t-body txt-secondary" style={{ margin: '24px 0 8px' }}>{t('storageLocal')}</p>

      <Link href='/me/privacy' className='btn btn-ghost btn-full'>Privacy</Link>
      <Link href='/me/settings' className='btn btn-ghost btn-full' style={{ marginTop: 8 }}>Settings</Link>
    </div>
  )
}
