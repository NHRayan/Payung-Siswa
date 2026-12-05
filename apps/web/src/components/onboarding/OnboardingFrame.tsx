// Author: Nahid Hasan Rayan (NHR)
// Two-panel frame for account creation: a Night panel with rain on the left (desktop),
// the form on the right, with a step indicator that reads as text to screen readers.
import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { CalendarCheck, ListChecks, Users } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { Wordmark, PayungMark } from '@/components/canopy/Canopy'
import { SiteCredit } from '@/components/site/SiteCredit'
import { LanguageMenu } from '@/components/locale/LanguageMenu'
import { NightLayers } from '@/components/ui/night-field'
import styles from '@/styles/onboarding.module.css'

export const ONBOARDING_STEPS = ['account', 'about', 'privacy'] as const
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]

export function OnboardingFrame({ step, children, locale }: { step: OnboardingStep; children: ReactNode; locale?: string }) {
  const t = useTranslations('onboard')
  const index = ONBOARDING_STEPS.indexOf(step)
  return (
    <div className={styles.frame}>
      <aside className={styles.panel}>
        <NightLayers />
        <div className={styles.panelInner}>
          <Link href="/" className={styles.panelBrand}><Wordmark onNight /></Link>
          <div className={styles.panelCopy}>
            <p className={styles.panelTitle}>{t('panel.title')} <em>{t('panel.titleEm')}</em></p>
            <p className={styles.panelLead}>{t('panel.lead')}</p>
            <ul className={styles.benefits}>
              <li><CalendarCheck size={20} strokeWidth={1.75} aria-hidden="true" /><span><strong>{t('panel.b1')}</strong>{t('panel.b1body')}</span></li>
              <li><ListChecks size={20} strokeWidth={1.75} aria-hidden="true" /><span><strong>{t('panel.b2')}</strong>{t('panel.b2body')}</span></li>
              <li><Users size={20} strokeWidth={1.75} aria-hidden="true" /><span><strong>{t('panel.b3')}</strong>{t('panel.b3body')}</span></li>
            </ul>
          </div>
          <p className={styles.panelFoot}>{t('panel.foot')}</p>
        </div>
      </aside>

      <div className={styles.formSide}>
        <div className={styles.formTop}>
          <Link href="/" className={styles.mobileBrand} aria-label="Payung Siswa"><PayungMark size={36} /></Link>
          {locale && <LanguageMenu locale={locale} label={t('language')} />}
        </div>
        <div className={styles.formInner}>
          <ol className={styles.stepper} aria-label={t('steps.label', { n: index + 1, total: ONBOARDING_STEPS.length })}>
            {ONBOARDING_STEPS.map((s, i) => (
              <li key={s} className={i < index ? styles.stepDone : i === index ? styles.stepNow : undefined} aria-current={i === index ? 'step' : undefined}>
                <span className={styles.stepBar} aria-hidden="true" />
                <span className={styles.stepLabel}>{t(`steps.${s}`)}</span>
              </li>
            ))}
          </ol>
          {children}
          <div className={styles.frameCredit}><SiteCredit compact /></div>
        </div>
      </div>
    </div>
  )
}
