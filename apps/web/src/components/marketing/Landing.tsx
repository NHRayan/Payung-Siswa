// Author: Nahid Hasan Rayan (NHR)
import { getTranslations } from 'next-intl/server'
import { ArrowRight, Globe, ListChecks, BellRing, Clock3, Stethoscope, ScanLine, Map, CircleCheck, Smartphone, Send, ShieldCheck } from 'lucide-react'
import { renewalDates } from '@payung/engine'
import { Link } from '@/i18n/navigation'
import { ShaderAnimation } from '@/components/ui/shader-lines'
import { RainCanopy, CanopyGauge, PayungMark, StatusChip, ARCS } from '@/components/canopy/Canopy'
import { dayLabel } from '@/lib/format'
import { WalkingCat } from '@/components/pets/WalkingCat'
import styles from '@/styles/landing.module.css'

const LOCALES: [string, string][] = [['en', 'English'], ['ms', 'Bahasa Melayu'], ['zh-Hans', '中文'], ['ar', 'العربية']]
const SOURCES = ['registrar', 'utmi', 'emgs', 'pku', 'mjiit'] as const
const PAIRS = [
  { n: '01', Icon: ListChecks },
  { n: '02', Icon: BellRing },
  { n: '03', Icon: Clock3 },
  { n: '04', Icon: Stethoscope },
] as const
const STEPS = [
  { n: '01', Icon: ScanLine, key: 'add' },
  { n: '02', Icon: Map, key: 'roadmap' },
  { n: '03', Icon: CircleCheck, key: 'done' },
] as const
const PRIVACY = [
  { Icon: Smartphone, key: 'p1' },
  { Icon: Send, key: 'p2' },
  { Icon: ShieldCheck, key: 'p3' },
] as const

// Illustration only: the worked example from the UTM KL checklist (expiry Sun 14 Mar 2027, seen on Sat 5 Dec).
const SAMPLE = renewalDates('2027-03-14')

export default async function Landing({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: 'site' })
  const d = (s: string) => dayLabel(s, locale)

  return (
    <div className={styles.site}>
      <section className={styles.hero}>
        <RainCanopy variant="hero" />
        <ShaderAnimation className={styles.shader} arc={ARCS.hero} />

        <header className={styles.header}>
          <Link href="/" className={styles.brand}>
            <PayungMark size={40} />
            <span>Payung Siswa</span>
          </Link>
          <nav aria-label={t('nav.label')} className={styles.siteNav}>
            <a href="#how">{t('nav.how')}</a>
            <a href="#privacy">{t('nav.privacy')}</a>
          </nav>
          <div className={styles.headerActions}>
            <details className={styles.lang}>
              <summary aria-label={t('nav.language')}>
                <Globe size={15} strokeWidth={1.8} aria-hidden="true" />
                <span>{locale === 'zh-Hans' ? '中文' : locale.toUpperCase()}</span>
              </summary>
              <ul>
                {LOCALES.map(([code, name]) => (
                  <li key={code}>
                    <a href={`/${code}`} lang={code} aria-current={code === locale ? 'true' : undefined}>{name}</a>
                  </li>
                ))}
              </ul>
            </details>
            <Link href="/sign-in?mode=signin" className={styles.signIn}>{t('nav.signIn')}</Link>
            <Link href="/sign-in" className={styles.headerCta}>{t('cta')}</Link>
          </div>
        </header>

        <div className={styles.heroBody}>
          <div className={styles.heroCopy}>
            <span className={styles.kicker}>{t('hero.kicker')}</span>
            <h1 className={styles.heroTitle}>
              {t('hero.title')} <em>{t('hero.titleEm')}</em>
            </h1>
            <p className={styles.heroLead}>{t('hero.lead')}</p>
            <div className={styles.heroActions}>
              <Link href="/sign-in" className={styles.ctaRain}>
                {t('cta')}
                <ArrowRight size={18} strokeWidth={2} aria-hidden="true" className={styles.flip} />
              </Link>
              <Link href="/sign-in?mode=signin" className={styles.ctaGhost}>{t('hero.haveAccount')}</Link>
            </div>
            <span className={styles.heroNote}>{t('hero.note')}</span>
          </div>

          <div className={styles.heroCardWrap}>
            <div className={styles.heroCard} aria-hidden="true">
              <div className={styles.cardHead}>
                <span className={styles.cardKicker}>{t('preview.kicker')}</span>
                <StatusChip tone="ok">{t('preview.today')}</StatusChip>
              </div>
              <span className={styles.cardTitle}>{t('preview.title')}</span>
              <div className={styles.cardNight}>
                <CanopyGauge size="sm" progress={0.05} sunAt={0.43} emberAt={0.57} value="9" unit={t('preview.unit')} label={t('preview.unit')} />
                <dl className={styles.cardDates}>
                  <div><dt>{d(SAMPLE.start)}</dt><dd>{t('dates.start')}</dd></div>
                  <div><dt>{d(SAMPLE.target)}</dt><dd>{t('dates.target')}</dd></div>
                  <div><dt>{d(SAMPLE.lastDay)}</dt><dd>{t('dates.lastDayShort')}</dd></div>
                </dl>
              </div>
              <div className={styles.cardActions}>
                <span className={styles.cardPrimary}>{t('preview.doIt')}</span>
                <span className={styles.cardSecondary}>{t('preview.all')}</span>
              </div>
            </div>
            <p className="sr-only">{t('preview.sr')}</p>
          </div>
        </div>
      </section>

      <section className={styles.checkWrap} aria-labelledby="rules-title">
        <div className={styles.checkCard}>
          <h2 id="rules-title" className={styles.checkTitle}>{t('rules.title')}</h2>
          <dl className={styles.checkResults}>
            <div className={styles.resStart}><dt>{t('rules.startLabel')}</dt><dd>{t('rules.start')}</dd></div>
            <div className={styles.resPlain}><dt>{t('rules.targetLabel')}</dt><dd>{t('rules.target')}</dd></div>
            <div className={styles.resWarn}><dt>{t('rules.lastLabel')}</dt><dd>{t('rules.last')}</dd></div>
            <div className={styles.resCta}>
              <p>{t('rules.cta')}</p>
              <Link href="/sign-in">{t('cta')}<ArrowRight size={16} strokeWidth={2} aria-hidden="true" className={styles.flip} /></Link>
            </div>
          </dl>
          <p className={styles.checkNote}>{t('rules.note')}</p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="weather-title">
        <div className={styles.sectionHead}>
          <h2 id="weather-title" className={styles.h2}>{t('weather.title')}</h2>
          <p className={styles.sectionLead}>{t('weather.lead')}</p>
        </div>
        <div className={styles.pairs}>
          <div className={styles.pairsHead} aria-hidden="true">
            <span>{t('weather.rain')}</span>
            <span>{t('weather.canopy')}</span>
          </div>
          <ol className={styles.pairList}>
            {PAIRS.map(({ n, Icon }) => (
              <li key={n} className={styles.pair}>
                <div className={styles.pairRain}>
                  <span className={styles.pairNum}>{n}</span>
                  <p><span className="sr-only">{t('weather.rain')}: </span>{t(`weather.r${n}`)}</p>
                </div>
                <div className={styles.pairCanopy}>
                  <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                  <p><span className="sr-only">{t('weather.canopy')}: </span>{t(`weather.c${n}`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="how" className={styles.section} aria-labelledby="how-title">
        <div className={styles.sectionHead}>
          <h2 id="how-title" className={styles.h2}>{t('how.title')}</h2>
        </div>
        <ol className={styles.steps}>
          {STEPS.map(({ n, Icon, key }) => (
            <li key={n} className={styles.step}>
              <div className={styles.stepTop}>
                <span className={styles.stepNum}>{n}</span>
                <span className={styles.stepIcon}><Icon size={20} strokeWidth={1.75} aria-hidden="true" /></span>
              </div>
              <h3 className={styles.h3}>{t(`how.${key}.title`)}</h3>
              <p>{t(`how.${key}.body`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="privacy" className={styles.privacy} aria-labelledby="privacy-title">
        <RainCanopy variant="band" />
        <div className={styles.privacyInner}>
          <h2 id="privacy-title" className={styles.privacyTitle}>
            {t('privacy.title')} <em>{t('privacy.titleEm')}</em>
          </h2>
          <ul className={styles.privacyList}>
            {PRIVACY.map(({ Icon, key }) => (
              <li key={key}>
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                <span>{t(`privacy.${key}`)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.sources} aria-labelledby="sources-title">
        <h2 id="sources-title" className={styles.sourcesTitle}>{t('sources.title')}</h2>
        <ul>
          {SOURCES.map((k) => <li key={k}>{t(`sources.${k}`)}</li>)}
        </ul>
      </section>

      <section className={styles.final} aria-labelledby="final-title">
        <RainCanopy variant="card" className={styles.finalRain} />
        <div className={styles.finalInner}>
          <h2 id="final-title" className={styles.finalTitle}>{t('final.title')}</h2>
          <Link href="/sign-in" className={styles.ctaNight}>
            {t('cta')}
            <ArrowRight size={18} strokeWidth={2} aria-hidden="true" className={styles.flip} />
          </Link>
        </div>
      </section>

      <footer className={styles.footer}>
        <span className={styles.footBrand}><PayungMark size={28} /> {t('footer.line')}</span>
        <nav aria-label={t('footer.label')}>
          <Link href="/terms">{t('footer.terms')}</Link>
          <Link href="/sign-in?mode=signin">{t('nav.signIn')}</Link>
        </nav>
      </footer>
      <WalkingCat />
    </div>
  )
}
