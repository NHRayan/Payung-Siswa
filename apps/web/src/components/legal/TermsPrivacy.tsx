// Author: Nahid Hasan Rayan (NHR)
import { getTranslations } from 'next-intl/server'
import { ArrowLeft } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { Wordmark } from '@/components/canopy/Canopy'
import { SiteCredit } from '@/components/site/SiteCredit'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'

type Section = { h: string; p: string[] }

/** Terms of Use and Privacy Notice, open to everyone, numbered so they can be cited. */
export async function TermsPrivacy({ locale, kind }: { locale: string; kind: 'terms' | 'privacy' }) {
  const t = await getTranslations({ locale, namespace: 'legal2' })
  const sections = t.raw(kind) as Section[]
  const short = t.raw(kind === 'terms' ? 'termsShort' : 'privacyShort') as string[]
  return (
    <div className={`${ws.page} ${s.legal}`}>
      <div className={ws.head}>
        <Link href="/" aria-label="Payung Siswa"><Wordmark /></Link>
        <Link href="/" className={ws.linkBtn}><ArrowLeft size={16} aria-hidden="true" className={ws.flip} />{t('back')}</Link>
      </div>
      <header className={ws.headText}>
        <h1 className={ws.title}>{kind === 'terms' ? t('termsTitle') : t('privacyTitle')}</h1>
        <p className={ws.date}>{t('effective')}</p>
      </header>
      <section className={ws.card} aria-labelledby="short">
        <h2 id="short" className={ws.cardTitle}>{t('shortTitle')}</h2>
        <ul className={s.dangerList}>{short.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>
      <article className={s.prose}>
        {sections.map((sec, i) => (
          <section key={sec.h} id={`s${i + 1}`}>
            <h2>{i + 1}. {sec.h}</h2>
            {sec.p.map((p) => <p key={p}>{p}</p>)}
          </section>
        ))}
      </article>
      <Link href={kind === 'terms' ? '/privacy' : '/terms'} className={ws.linkBtn}>{kind === 'terms' ? t('otherTerms') : t('otherPrivacy')}</Link>
      <footer className={s.legalFoot}><SiteCredit /></footer>
    </div>
  )
}
