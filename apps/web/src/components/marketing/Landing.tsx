// Author: Nahid Hasan Rayan (NHR)
// Public landing page: one idea per section, generous space, one dark product moment.
import { getTranslations } from 'next-intl/server'
import { ArrowRight, ListChecks, Clock3, HeartPulse, MessageCircle, Smartphone, Eye, ShieldCheck } from 'lucide-react'
import { renewalDates } from '@payung/engine'
import { Link } from '@/i18n/navigation'
import { CanopyGauge, PayungMark, RainCanopy } from '@/components/canopy/Canopy'
import { LanguageMenu } from '@/components/locale/LanguageMenu'
import { SiteCredit } from '@/components/site/SiteCredit'
import { dayLabel } from '@/lib/format'
import s from '@/styles/landing.module.css'

const FEATURES = [
  { key: 'plan', Icon: ListChecks },
  { key: 'offices', Icon: Clock3 },
  { key: 'care', Icon: HeartPulse },
  { key: 'ask', Icon: MessageCircle },
] as const
const PRIVACY = [{ key: 'p1', Icon: Smartphone }, { key: 'p2', Icon: Eye }, { key: 'p3', Icon: ShieldCheck }] as const
const SOURCES = ['registrar', 'utmi', 'emgs', 'pku', 'mjiit'] as const
const RULE = ['start', 'target', 'last'] as const

// Illustration only: the worked example from the UTM KL checklist (expiry Sun 14 Mar 2027).
const SAMPLE = renewalDates('2027-03-14')

export default async function Landing({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: 'home3' })
  const d = (x: string) => dayLabel(x, locale)

  return (
    <div className={s.site}>
      <header className={s.header}>
        <div className={s.bar}>
          <Link href="/" className={s.brand} aria-label="Payung Siswa, home">
            <PayungMark size={32} />
            <span>Payung Siswa</span>
          </Link>
          <nav aria-label={t('nav.label')} className={s.nav}>
            <a href="#how">{t('nav.how')}</a>
            <a href="#privacy">{t('nav.privacy')}</a>
          </nav>
          <div className={s.actions}>
            <LanguageMenu locale={locale} label={t('nav.language')} />
            <Link href="/sign-in?mode=signin" className={s.signIn}>{t('nav.signIn')}</Link>
            <Link href="/sign-in" className={s.headCta}>{t('nav.create')}</Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className={s.hero} aria-labelledby="hero-title">
          <div className={s.heroCopy}>
            <p className={s.kicker}>{t('hero.kicker')}</p>
            <h1 id="hero-title" className={s.title}>{t('hero.title')} <em>{t('hero.em')}</em></h1>
            <p className={s.lead}>{t('hero.lead')}</p>
            <div className={s.ctas}>
              <Link href="/sign-in" className={s.primary}>
                {t('hero.create')}<ArrowRight size={18} strokeWidth={2} aria-hidden="true" className={s.flip} />
              </Link>
              <Link href="/sign-in?mode=signin" className={s.secondary}>{t('hero.signIn')}</Link>
            </div>
            <ul className={s.trust}>
              {(['free', 'private', 'sourced'] as const).map((k) => <li key={k}>{t(`hero.trust.${k}`)}</li>)}
            </ul>
          </div>

          <figure className={s.preview} aria-labelledby="preview-cap">
            <div className={s.device}>
              <RainCanopy variant="card" className={s.shader} />
              <div className={s.deviceInner}>
                <div className={s.deviceTop}>
                  <span>{t('preview.kicker')}</span>
                  <span className={s.today}>{t('preview.today')}</span>
                </div>
                <p className={s.deviceTitle}>{t('preview.title')}</p>
                <div className={s.gaugeRow}>
                  <CanopyGauge size="sm" progress={0.05} sunAt={0.43} emberAt={0.57} value="9" unit={t('preview.unit')} label={t('preview.unit')} />
                  <dl className={s.dates}>
                    {RULE.map((k) => (
                      <div key={k}><dt>{d(SAMPLE[k === 'last' ? 'lastDay' : k])}</dt><dd>{t(`rule.${k}.short`)}</dd></div>
                    ))}
                  </dl>
                </div>
                <span className={s.deviceBtn}>{t('preview.doIt')}</span>
              </div>
            </div>
            <figcaption id="preview-cap" className={s.caption}>{t('preview.caption')}</figcaption>
          </figure>
        </section>

        <section id="how" className={s.section} aria-labelledby="rule-title">
          <div className={s.head}>
            <p className={s.eyebrow}>{t('rule.eyebrow')}</p>
            <h2 id="rule-title" className={s.h2}>{t('rule.title')}</h2>
            <p className={s.sub}>{t('rule.lead')}</p>
          </div>
          <ol className={s.timeline}>
            {RULE.map((k, i) => (
              <li key={k} className={s[`tl${i}` as 'tl0']}>
                <span className={s.dot} aria-hidden="true" />
                <span className={s.when}>{t(`rule.${k}.when`)}</span>
                <span className={s.what}>{t(`rule.${k}.what`)}</span>
              </li>
            ))}
          </ol>
          <p className={s.fine}>{t('rule.source')}</p>
        </section>

        <section className={s.section} aria-labelledby="features-title">
          <div className={s.head}>
            <p className={s.eyebrow}>{t('features.eyebrow')}</p>
            <h2 id="features-title" className={s.h2}>{t('features.title')}</h2>
          </div>
          <ul className={s.features}>
            {FEATURES.map(({ key, Icon }) => (
              <li key={key}>
                <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
                <h3>{t(`features.${key}.title`)}</h3>
                <p>{t(`features.${key}.body`)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="privacy" className={s.privacy} aria-labelledby="privacy-title">
          <h2 id="privacy-title" className={s.statement}>{t('privacy.title')} <em>{t('privacy.em')}</em></h2>
          <ul className={s.points}>
            {PRIVACY.map(({ key, Icon }) => (
              <li key={key}><Icon size={18} strokeWidth={1.75} aria-hidden="true" /><span>{t(`privacy.${key}`)}</span></li>
            ))}
          </ul>
        </section>

        <section className={s.sources} aria-labelledby="sources-title">
          <h2 id="sources-title">{t('sources.title')}</h2>
          <ul>{SOURCES.map((k) => <li key={k}>{t(`sources.${k}`)}</li>)}</ul>
        </section>

        <section className={s.final} aria-labelledby="final-title">
          <h2 id="final-title" className={s.h2}>{t('final.title')}</h2>
          <p className={s.sub}>{t('final.lead')}</p>
          <Link href="/sign-in" className={s.primary}>
            {t('hero.create')}<ArrowRight size={18} strokeWidth={2} aria-hidden="true" className={s.flip} />
          </Link>
        </section>
      </main>

      <footer className={s.footer}>
        <div className={s.footTop}>
          <Link href="/" className={s.brand} aria-label="Payung Siswa, home"><PayungMark size={28} /><span>Payung Siswa</span></Link>
          <nav aria-label={t('footer.label')} className={s.footNav}>
            <Link href="/terms">{t('footer.terms')}</Link>
            <Link href="/privacy">{t('footer.privacy')}</Link>
            <Link href="/sign-in?mode=signin">{t('nav.signIn')}</Link>
            <Link href="/sign-in">{t('nav.create')}</Link>
          </nav>
        </div>
        <SiteCredit />
      </footer>
    </div>
  )
}
