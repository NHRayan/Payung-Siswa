// Author: Nahid Hasan Rayan (NHR)
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import LandingTryIt from '@/components/LandingTryIt'
import LandingWave from '@/components/LandingWave'
import styles from '@/styles/landing-v4.module.css'

export const metadata = {
  title: 'Payung Siswa â€” Your international student journey, simplified',
  description: 'A clearer way to understand student-pass dates, prepare next steps and find support at UTM Kuala Lumpur.',
}

type Feature = { title: string; body: string; badge: string }
type Step = { title: string; body: string }
type PrivacyCard = { title: string; body: string }

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations({ locale, namespace: 'landingV4' })
  const ticker = t.raw('ticker') as string[]
  const features = t.raw('features.items') as Feature[]
  const steps = t.raw('steps.items') as Step[]
  const privacyCards = t.raw('privacy.cards') as PrivacyCard[]

  return (
    <div className={`content ${styles.page}`}>
      <section className={styles.hero} aria-labelledby="landing-title">
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>{t('eyebrow')}</p>
          <h1 id="landing-title" className={styles.heroTitle}>{t('title')}</h1>
          <p className={styles.tagline}>{t('tagline')}</p>
          <p className={styles.heroText}>{t('subtitle')}</p>
          <div className={styles.actions}>
            <Link href="/check" className={`${styles.button} ${styles.buttonPrimary}`}>{t('primaryCta')}</Link>
            <Link href="/home" className={`${styles.button} ${styles.buttonSecondary}`}>{t('secondaryCta')}</Link>
          </div>
          <p className={styles.heroNote}>{t('privacyNote')}</p>
        </div>
        <div className={styles.heroVisual}>
          <LandingWave />
        </div>
        <a className={styles.scrollCue} href="#try" aria-label={t('scrollLabel')}><span /></a>
      </section>

      <div className={styles.ticker} aria-label={t('tickerLabel')}>
        {ticker.map((item, index) => <span key={`${item}-${index}`}>{item}</span>)}
      </div>

      <section id="try" className={styles.trySection} aria-labelledby="try-title">
        <div className={styles.sectionIntro}>
          <p className={styles.sectionKicker}>{t('tryIt.eyebrow')}</p>
          <h2 id="try-title" className={styles.sectionTitle}>{t('tryIt.title')}</h2>
          <p className={styles.sectionText}>{t('tryIt.intro')}</p>
        </div>
        <LandingTryIt />
      </section>

      <section className={styles.section} aria-labelledby="features-title">
        <div className={styles.sectionIntro}>
          <p className={styles.sectionKicker}>{t('features.eyebrow')}</p>
          <h2 id="features-title" className={styles.sectionTitle}>{t('features.title')}</h2>
          <p className={styles.sectionText}>{t('features.intro')}</p>
        </div>
        <div className={styles.featureGrid}>
          {features.map((feature, index) => (
            <article className={styles.featureCard} key={feature.title}>
              <span className={styles.featureNumber}>{String(index + 1).padStart(2, '0')}</span>
              <span className={styles.featureBadge}>{feature.badge}</span>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="steps-title">
        <div className={styles.sectionIntro}>
          <p className={styles.sectionKicker}>{t('steps.eyebrow')}</p>
          <h2 id="steps-title" className={styles.sectionTitle}>{t('steps.title')}</h2>
        </div>
        <div className={styles.stepsGrid}>
          {steps.map((step, index) => (
            <article className={styles.stepCard} key={step.title}>
              <span className={styles.stepNumber}>{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.assistantBand} aria-labelledby="assistant-title">
        <div>
          <p className={styles.sectionKicker}>{t('assistant.eyebrow')}</p>
          <h2 id="assistant-title" className={styles.bandTitle}>{t('assistant.title')}</h2>
          <p className={styles.bandText}>{t('assistant.body')}</p>
        </div>
        <div className={styles.bandVisual}><LandingWave compact /></div>
      </section>

      <section className={styles.section} aria-labelledby="privacy-title">
        <div className={styles.sectionIntro}>
          <p className={styles.sectionKicker}>{t('privacy.eyebrow')}</p>
          <h2 id="privacy-title" className={styles.sectionTitle}>{t('privacy.title')}</h2>
          <p className={styles.sectionText}>{t('privacy.intro')}</p>
        </div>
        <div className={styles.privacyGrid}>
          {privacyCards.map((card) => (
            <article className={styles.privacyCard} key={card.title}>
              <h3>{card.title}</h3>
              <p>{card.body}</p>
            </article>
          ))}
        </div>
        <div className={styles.legalLinks}>
          <Link href="/privacy">{t('privacy.privacyLink')}</Link>
          <Link href="/terms">{t('privacy.termsLink')}</Link>
        </div>
      </section>

      <section className={styles.finalCta} aria-labelledby="final-title">
        <p className={styles.sectionKicker}>{t('finalCta.eyebrow')}</p>
        <h2 id="final-title" className={styles.finalTitle}>{t('finalCta.title')}</h2>
        <div className={styles.actions}>
          <Link href="/check" className={`${styles.button} ${styles.buttonPrimary}`}>{t('primaryCta')}</Link>
          <Link href="/home" className={`${styles.button} ${styles.buttonSecondary}`}>{t('secondaryCta')}</Link>
        </div>
      </section>

      <p className={styles.footerNote}>{t('footer')}</p>
    </div>
  )
}
