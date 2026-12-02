// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { getTranslations } from 'next-intl/server'

// Static content, plain words.
export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations({ locale, namespace: 'privacy' })
  const section = (title: string, body: string) => (
    <section style={{ marginBottom: 16 }}>
      <p className="t-h3" style={{ marginBottom: 4 }}>{title}</p>
      <p className="t-body txt-secondary">{body}</p>
    </section>
  )

  return (
    <div className="content">
      <h1 className="t-h1" style={{ marginBottom: 16 }}>{t('title')}</h1>
      <div className="card" style={{ padding: 16 }}>
        {section(t('storedTitle'), t('storedBody'))}
        {section(t('neverTitle'), t('neverBody'))}
        {section(t('telemetryTitle'), t('telemetryBody'))}
        {section(t('thirdPartyTitle'), t('thirdPartyBody'))}
        {section(t('linksTitle'), '')}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href='/me' className='btn btn-ghost t-small'>{t('linksTitle')}</Link>
        </div>
      </div>
      <p className="t-caption txt-muted" style={{ marginTop: 12 }}>{t('version', { version: '2026-12-01' })}</p>
    </div>
  )
}
