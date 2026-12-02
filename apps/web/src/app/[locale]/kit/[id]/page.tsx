// Author: Nahid Hasan Rayan (NHR)
import { notFound } from 'next/navigation'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { pick } from '@payung/contract'
import { apiServer } from '@/lib/serverData'
import { BackLink } from '@/components/BackLink'
import { StatusPill } from '@/components/PillsStatus'
import { ExternalLink } from 'lucide-react'
import { GuideProgress } from './GuideProgress'

export default async function GuidePage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params
  setRequestLocale(locale)
  const t = await getTranslations({ locale, namespace: 'kit' })
  const kit = await apiServer.kit()
  const item = kit.items.find((k) => k.id === id)
  if (!item || item.status === 'draft') notFound()

  // Link items (the search index routes here for every kit item) render a summary card
  // with the external source; guides render their numbered steps.
  if (item.kind === 'link') {
    return (
      <div className="content">
        <BackLink href="/kit" />
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
          <h1 className="t-h1" style={{ marginBottom: 4 }}>{pick(item.title, locale as 'en')}</h1>
          <StatusPill status={item.status} />
        </div>
        <p className="t-small txt-secondary" style={{ margin: '8px 0 16px' }}>{pick(item.summary, locale as 'en')}</p>
        <a href={item.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary" style={{ gap: 6 }}>
          {item.sourceTitle}
          <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />
        </a>
        <p className="t-caption txt-muted" style={{ marginTop: 12 }}>
          {item.linkState === 'broken'
            ? 'This link was reported broken. It will be re-checked weekly.'
            : item.linkState === 'redirected'
              ? 'This link redirects. It will be re-checked weekly.'
              : null}
        </p>
      </div>
    )
  }

  if (!item.guide) notFound()

  return (
    <div className="content">
      <BackLink href="/kit" />
      <h1 className="t-h1" style={{ marginBottom: 4 }}>{pick(item.title, locale as 'en')}</h1>
      <p className="t-small txt-secondary" style={{ marginBottom: 16 }}>{pick(item.summary, locale as 'en')}</p>
      <GuideProgress kitId={item.id} steps={item.guide.steps.map((s) => ({ key: s.key, title: pick(s.title, locale as 'en'), body: pick(s.body, locale as 'en') }))} />
    </div>
  )
}
