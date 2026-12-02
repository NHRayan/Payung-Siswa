// Author: Nahid Hasan Rayan (NHR)
'use client'
// NeedsVerificationPanel: never green, never a band colour. The hatch is the information.
import { useTranslations, useLocale } from 'next-intl'
import { MessageCircle, Copy } from 'lucide-react'
import type { CheckResult } from '@payung/contract'
import { useToast } from '@/components/Toast'

export function NeedsVerificationPanel({ result }: { result: CheckResult }) {
  const t = useTranslations('verify')
  const tc = useTranslations('common')
  const locale = useLocale()
  const toast = useToast()

  const days = Math.abs(result.daysBeforeExpiry)
  const conflictKey = result.reasons.includes('GAP') ? 'GAP' : result.reasons.includes('OVERLAP') ? 'OVERLAP' : 'default'
  const known = t(`conflict.${conflictKey}`, { days })
  const advice = conflictKey === 'GAP' ? t('adviceGap') : t('adviceDefault')
  const message = t('message', { expiry: result.expiry })

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message)
      toast.show({ message: tc('copied') })
    } catch {
      toast.show({ message: tc('copy'), error: true })
    }
  }

  return (
    <div className="hatch-edge" style={{ borderRadius: 6, padding: 16 }}>
      <h3 className="t-h3" style={{ margin: 0 }}>{t('title')}</h3>
      <p className="t-kicker" style={{ margin: '16px 0 4px' }}>{t('whatWeKnow')}</p>
      <p className="t-body">{known}</p>
      <p className="t-kicker" style={{ margin: '16px 0 4px' }}>{t('whatToDo')}</p>
      <p className="t-body">{advice}</p>
      <p className="t-kicker" style={{ margin: '16px 0 8px' }}>{t('askUtm')}</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn btn-ghost" onClick={copyMessage} style={{ gap: 6 }}>
          <Copy size={16} strokeWidth={1.5} aria-hidden="true" />
          {t('copyMessage')}
        </button>
        <a
          className="btn btn-ghost"
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          style={{ gap: 6 }}
        >
          <MessageCircle size={16} strokeWidth={1.5} aria-hidden="true" />
          {t('whatsapp')}
        </a>
      </div>
    </div>
  )
}
