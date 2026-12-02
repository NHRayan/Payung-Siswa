// Author: Nahid Hasan Rayan (NHR)
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { pick } from '@payung/contract'
import { apiServer } from '@/lib/serverData'
import { StatusPill } from '@/components/PillsStatus'
import { BackLink } from '@/components/BackLink'
import { Link } from '@/i18n/navigation'
import { ExternalLink } from 'lucide-react'

export default async function KitPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations({ locale, namespace: 'kit' })
  const kit = await apiServer.kit()

  // Draft items never shown.
  const items = kit.items.filter((k) => k.status !== 'draft')
  const categories = [...new Set(items.map((k) => k.category))]

  return (
    <div className="content">
      <BackLink href="/help" />
      <h1 className="t-h1" style={{ marginBottom: 16 }}>{t('title')}</h1>
      {categories.map((cat) => (
        <section key={cat}>
          <p className="t-h3" style={{ margin: '16px 0 8px' }}>{t(`categories.${cat}`) ?? cat}</p>
          {items.filter((k) => k.category === cat).map((k) => (
            <div key={k.id} className="card" style={{ padding: 16, marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                <div>
                  <p className="t-body" style={{ fontWeight: 500 }}>{pick(k.title, locale as 'en')}</p>
                  <p className="t-small txt-secondary">{pick(k.summary, locale as 'en')}</p>
                </div>
                <StatusPill status={k.status} />
              </div>
              {/* Guides route in-app; links open a new tab (external source). */}
              {k.kind === 'guide' ? (
                <Link href={`/kit/${k.id}`} className="btn btn-secondary" style={{ marginTop: 12, gap: 6 }}>
                  {t('open')}
                </Link>
              ) : (
                <a
                  href={k.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                  style={{ marginTop: 12, gap: 6 }}
                >
                  {k.sourceTitle}
                  <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />
                </a>
              )}
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
