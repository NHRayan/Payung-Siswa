// Author: Nahid Hasan Rayan (NHR)
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import styles from '@/styles/portal.module.css'

export const metadata = { title: 'Payung Siswa — Student support, made clearer' }

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations({ locale, namespace: 'landing' })
  const h = await getTranslations({ locale, namespace: 'portal.home' })

  return (
    <div className={`content ${styles.portalPage}`}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className="t-kicker">{t('eyebrow')}</p>
          <h1 className={styles.heroTitle}>{t('promise1')} {t('promise2')}</h1>
          <p className={styles.heroText}>{t('heroBody')}</p>
          <div className={styles.actions}>
            <Link href="/check" className="btn btn-primary">{t('cta')}</Link>
            <Link href="/home" className="btn btn-ghost">{t('secondaryCta')}</Link>
          </div>
          <p className="t-caption txt-muted">{t('noSignup')}</p>
        </div>
        <aside className={styles.heroPanel} aria-label={h('title')}>
          <p className="t-kicker">{h('quickActions')}</p>
          <div>
            <p className="t-h3">{h('check')}</p>
            <p className="t-small txt-secondary">{h('checkBody')}</p>
          </div>
          <div className={styles.panelLine}>
            <span className="t-small">{h('plan')}</span>
            <span className="t-caption txt-muted">01</span>
          </div>
          <div className={styles.panelLine}>
            <span className="t-small">{h('documents')}</span>
            <span className="t-caption txt-muted">02</span>
          </div>
          <div className={styles.panelLine}>
            <span className="t-small">{h('appointments')}</span>
            <span className="t-caption txt-muted">03</span>
          </div>
        </aside>
      </section>

      <section className={styles.featureSection} aria-labelledby="student-tools-title">
        <div className={styles.pageIntro}>
          <h2 id="student-tools-title" className="t-h2">{h('title')}</h2>
          <p className="t-body txt-secondary">{h('intro')}</p>
        </div>
        <div className={styles.featureGrid}>
          <Link href="/check" className={`card ${styles.featureCard}`}>
            <span className={styles.featureTitle}>{h('check')}</span>
            <span className={styles.featureBody}>{h('checkBody')}</span>
          </Link>
          <Link href="/plan" className={`card ${styles.featureCard}`}>
            <span className={styles.featureTitle}>{h('plan')}</span>
            <span className={styles.featureBody}>{h('planBody')}</span>
          </Link>
          <Link href="/documents" className={`card ${styles.featureCard}`}>
            <span className={styles.featureTitle}>{h('documents')}</span>
            <span className={styles.featureBody}>{h('documentsBody')}</span>
          </Link>
        </div>
      </section>

      <section className={styles.notePanel}>
        <h2 className="t-h3">{t('privacyTitle')}</h2>
        <p className="t-body txt-secondary">{t('privacyBody')}</p>
        <div className={styles.actions}>
          <Link href="/privacy" className="btn btn-ghost">{t('privacyLink')}</Link>
          <Link href="/terms" className="btn btn-link">{t('termsLink')}</Link>
        </div>
      </section>
      <p className="t-caption txt-muted">{t('footer')}</p>
    </div>
  )
}