// Author: Nahid Hasan Rayan (NHR)
import { getTranslations } from 'next-intl/server'
import { ArrowLeft } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { Wordmark } from '@/components/canopy/Canopy'
import ws from '@/styles/workspace.module.css'
import s from '@/styles/p3.module.css'

const SECTIONS = ['what', 'ask', 'phone', 'usage', 'ai', 'share', 'choices', 'contact'] as const

/** Terms and privacy in one readable page, open to everyone. Pending UTM data-protection review. */
export async function TermsPrivacy({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: 'terms2' })
  const short = t.raw('short') as string[]
  return (
    <div className={`${ws.page} ${s.legal}`}>
      <div className={ws.head}>
        <Link href="/" aria-label="Payung Siswa"><Wordmark /></Link>
        <Link href="/home" className={ws.linkBtn}><ArrowLeft size={16} aria-hidden="true" className={ws.flip} />{t('back')}</Link>
      </div>
      <header className={ws.headText}>
        <h1 className={ws.title}>{t('title')}</h1>
        <p className={ws.date}>{t('effective')}</p>
        <p className={ws.warn}>{t('pending')}</p>
      </header>
      <section className={ws.card} aria-labelledby="short">
        <h2 id="short" className={ws.cardTitle}>{t('shortTitle')}</h2>
        <ul className={s.dangerList}>{short.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>
      <article className={s.prose}>
        {SECTIONS.map((k) => (
          <section key={k}>
            <h2>{t(`s.${k}.title`)}</h2>
            {(t.raw(`s.${k}.body`) as string[]).map((p) => <p key={p}>{p}</p>)}
          </section>
        ))}
      </article>
    </div>
  )
}
