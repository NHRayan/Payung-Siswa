// Author: Nahid Hasan Rayan (NHR)
// Landing: one dark field, ASCII monsoon that stops at the canopy, one call to action, every idea said once.
import { getTranslations } from 'next-intl/server'
import { ArrowRight, ArrowDown, ListChecks, Clock3, HeartPulse, MessageCircle } from 'lucide-react'
import { Reveal } from '@/components/ui/reveal'
import { DateTry, LiveOffices, AskDemo, TickList } from '@/components/marketing/LandingLive'
import { Link } from '@/i18n/navigation'
import { PayungMark } from '@/components/canopy/Canopy'
import { NightField } from '@/components/ui/night-field'
import { AsciiMonsoon } from '@/components/ui/ascii-monsoon'
import { LanguageMenu } from '@/components/locale/LanguageMenu'
import { SiteCredit } from '@/components/site/SiteCredit'
import { KlClock } from '@/components/marketing/KlClock'
import { WeatherCard } from '@/components/marketing/WeatherCard'
import { klSky } from '@/lib/server/weather'
import s from '@/styles/landing.module.css'

const PRIVACY = ['p1', 'p2', 'p3'] as const
const SOURCES = ['registrar', 'utmi', 'emgs', 'pku', 'mjiit', 'fai'] as const

export default async function Landing({ locale }: { locale: string }) {
  const [t, sky] = await Promise.all([getTranslations({ locale, namespace: 'home4' }), klSky()])
  return (
    <div className={s.site}>
      <NightField as="header" id="sky" sky={sky.scene} innerClassName={s.hero} labelledBy="hero-title">
        <AsciiMonsoon className={s.monsoon} scene={sky.scene} />
        <span className={`${s.corner} ${s.tl}`} aria-hidden="true" /><span className={`${s.corner} ${s.tr}`} aria-hidden="true" />
        <span className={`${s.corner} ${s.bl}`} aria-hidden="true" /><span className={`${s.corner} ${s.br}`} aria-hidden="true" />

        <div className={s.bar}>
          <Link href="/" className={s.brand} aria-label="Payung Siswa"><PayungMark size={30} /><span>Payung Siswa</span></Link>
          <span className={s.coords} aria-hidden="true">3.1727° N · 101.7225° E</span>
          <div className={s.actions}>
            <LanguageMenu locale={locale} label={t('language')} tone="dark" />
            <Link href="/sign-in?mode=signin" className={s.signIn}>{t('signIn')}</Link>
          </div>
        </div>

        <div className={s.heroBody}>
          <div className={s.heroCopy}>
            <p className={s.kicker}><span aria-hidden="true">///</span> {t('kicker')}</p>
            <h1 id="hero-title" className={s.title}>{t('title')} <em>{t('em')}</em></h1>
            <p className={s.lead}>{t('lead')}</p>
            <Link href="/sign-in" className={s.cta}>{t('cta')}<ArrowRight size={18} strokeWidth={2} aria-hidden="true" className={s.flip} /></Link>
            <p className={s.staffLine}>{t('staff.lead')} <Link href="/sign-in?mode=signin">{t('staff.link')}</Link></p>
          </div>
          <WeatherCard sky={sky} />
        </div>

        <div className={s.status}>
          <span className={s.clock} aria-hidden="true"><KlClock /></span>
          <a href="#rule" className={s.scroll} aria-hidden="true" tabIndex={-1}>{t('scroll')}<ArrowDown size={14} /></a>
        </div>
      </NightField>

      <main id="main">
        <section id="rule" className={s.section} aria-labelledby="rule-title">
          <p className={s.index}>01</p>
          <Reveal className={s.head}>
            <h2 id="rule-title" className={s.h2}>{t('rule.title')}</h2>
            <p className={s.sub}>{t('rule.lead')}</p>
          </Reveal>
          <Reveal className={s.tryWrap} delay={120}><DateTry /></Reveal>
        </section>

        <section className={s.section} aria-labelledby="roof-title">
          <p className={s.index}>02</p>
          <Reveal className={s.head}><h2 id="roof-title" className={s.h2}>{t('roof.title')}</h2></Reveal>
          <ul className={s.bento}>
            <Reveal as="li" className={`${s.tile} ${s.tileWide}`}>
              <ListChecks size={22} strokeWidth={1.6} aria-hidden="true" />
              <h3>{t('roof.plan.title')}</h3><p>{t('roof.plan.body')}</p>
              <TickList />
            </Reveal>
            <Reveal as="li" className={s.tile} delay={80}>
              <Clock3 size={22} strokeWidth={1.6} aria-hidden="true" />
              <h3>{t('roof.offices.title')}</h3><p>{t('roof.offices.body')}</p>
              <LiveOffices />
            </Reveal>
            <Reveal as="li" className={`${s.tile} ${s.tileDark} ${s.tileWide}`} delay={160}>
              <MessageCircle size={22} strokeWidth={1.6} aria-hidden="true" />
              <h3>{t('roof.ask.title')}</h3><p>{t('roof.ask.body')}</p>
              <AskDemo />
            </Reveal>
            <Reveal as="li" className={s.tile} delay={240}>
              <HeartPulse size={22} strokeWidth={1.6} aria-hidden="true" />
              <h3>{t('roof.care.title')}</h3><p>{t('roof.care.body')}</p>
              <span className={s.big999} aria-hidden="true">999</span>
            </Reveal>
          </ul>
        </section>

        <NightField as="section" innerClassName={s.privacy} labelledBy="privacy-title">
          <p className={s.indexDark}>03</p>
          <Reveal><h2 id="privacy-title" className={s.statement}>{t('privacy.title')} <em>{t('privacy.em')}</em></h2></Reveal>
          <ul className={s.points}>{PRIVACY.map((k) => <li key={k}>{t(`privacy.${k}`)}</li>)}</ul>
        </NightField>

        <section className={s.sources} aria-labelledby="sources-title">
          <h2 id="sources-title">{t('sources.title')}</h2>
          <ul>{SOURCES.map((k) => <li key={k}>{t(`sources.${k}`)}</li>)}</ul>
        </section>
      </main>

      <footer className={s.footer}>
        <SiteCredit />
      </footer>
    </div>
  )
}
