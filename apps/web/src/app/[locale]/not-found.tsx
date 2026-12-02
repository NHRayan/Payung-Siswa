// Author: Nahid Hasan Rayan (NHR)
import { Link } from '@/i18n/navigation'
import { getTranslations } from 'next-intl/server'
import { routing } from '@/i18n/routing'

export default async function NotFound({ params }: { params?: Promise<{ locale: string }> }) {
  const resolved = params ? await params : { locale: 'en' }
  const locale = routing.locales.includes(resolved.locale as never) ? resolved.locale : 'en'
  const t = await getTranslations({ locale, namespace: 'notFound' })
  return (
    <div className="content">
      <div className="card" style={{ padding: 16 }}>
        <h1 className="t-h3" style={{ marginBottom: 8 }}>{t('title')}</h1>
        <p className="t-body txt-secondary" style={{ marginBottom: 16 }}>{t('body')}</p>
        <Link href="/check" className="btn btn-primary">{t('cta')}</Link>
      </div>
    </div>
  )
}
