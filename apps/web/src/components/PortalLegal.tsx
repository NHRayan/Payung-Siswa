// Author: Nahid Hasan Rayan (NHR)
import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import styles from '@/styles/portal.module.css'

type LegalKind = 'terms' | 'privacy'

export async function PortalLegal({ kind, locale }: { kind: LegalKind; locale: string }) {
  const t = await getTranslations({ locale, namespace: 'legal' })
  const sections = kind === 'terms'
    ? [
        [t('termsAboutTitle'), t('termsAboutBody')],
        [t('termsScopeTitle'), t('termsScopeBody')],
        [t('termsAccuracyTitle'), t('termsAccuracyBody')],
        [t('termsAccountTitle'), t('termsAccountBody')],
        [t('termsAssistantTitle'), t('termsAssistantBody')],
        [t('termsRequestsTitle'), t('termsRequestsBody')],
        [t('termsConductTitle'), t('termsConductBody')],
        [t('termsAvailabilityTitle'), t('termsAvailabilityBody')],
        [t('termsContactTitle'), t('termsContactBody')],
      ]
    : [
        [t('privacyScopeTitle'), t('privacyScopeBody')],
        [t('privacyLocalTitle'), t('privacyLocalBody')],
        [t('privacySharingTitle'), t('privacySharingBody')],
        [t('privacyAssistantTitle'), t('privacyAssistantBody')],
        [t('privacyAccessTitle'), t('privacyAccessBody')],
        [t('privacyRetentionTitle'), t('privacyRetentionBody')],
        [t('privacyChoicesTitle'), t('privacyChoicesBody')],
      ]

  return (
    <div className={`content content-narrow ${styles.legalPage}`}>
      <div className={styles.pageIntro}>
        <p className="t-kicker">{t('eyebrow')}</p>
        <h1 className="t-h1">{kind === 'terms' ? t('termsTitle') : t('privacyTitle')}</h1>
        <p className="t-caption txt-muted">{t('updated', { date: '3 December 2026' })}</p>
      </div>
      <div className={styles.legalNotice}>
        <strong>{t('draftLabel')}</strong>
        <p className="t-small">{t('draftBody')}</p>
      </div>
      {sections.map(([title, body]) => (
        <section className={styles.legalSection} key={title}>
          <h2 className="t-h3">{title}</h2>
          <p className="t-body txt-secondary">{body}</p>
        </section>
      ))}
      <div className={styles.actions}>
        <Link href="/" className="btn btn-ghost">{t('backHome')}</Link>
        <Link href={kind === 'terms' ? '/privacy' : '/terms'} className="btn btn-link">
          {kind === 'terms' ? t('privacyTitle') : t('termsTitle')}
        </Link>
      </div>
    </div>
  )
}