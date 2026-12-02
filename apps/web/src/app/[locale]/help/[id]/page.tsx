// Author: Nahid Hasan Rayan (NHR)
// Task detail: summary, linked kit guides, linked office cards. Search routes here for task items.
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'
import { pick } from '@payung/contract'
import { SEED_TASKS } from '@payung/contract/seed'
import { apiServer } from '@/lib/serverData'
import { BackLink } from '@/components/BackLink'
import { OfficeCardStatic } from '@/components/OfficeCardStatic'
import { Link } from '@/i18n/navigation'

export default async function TaskDetailPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params
  setRequestLocale(locale)

  const task = SEED_TASKS.find((x) => x.id === id)
  if (!task) notFound()

  const [kit, offices] = await Promise.all([apiServer.kit(), apiServer.offices()])
  const kitItems = kit.items.filter((k) => task.kitIds.includes(k.id) && k.status !== 'draft')
  const taskOffices = offices.filter((o) => task.officeIds.includes(o.id))

  return (
    <div className="content">
      <BackLink href="/help" />
      <h1 className="t-h1" style={{ marginBottom: 4 }}>{pick(task.title, locale as 'en')}</h1>
      <p className="t-body txt-secondary" style={{ marginBottom: 16 }}>{pick(task.summary, locale as 'en')}</p>

      {kitItems.length > 0 && (
        <section>
          <p className="t-kicker" style={{ margin: '16px 0 8px' }}>Guides</p>
          {kitItems.map((k) => (
            <div key={k.id} className="card" style={{ padding: 16, marginBottom: 8 }}>
              <p className="t-body" style={{ fontWeight: 500 }}>{pick(k.title, locale as 'en')}</p>
              <p className="t-small txt-secondary">{pick(k.summary, locale as 'en')}</p>
              {k.kind === 'guide' && (
                <Link href={`/kit/${k.id}`} className="btn btn-secondary" style={{ marginTop: 12 }}>
                  Open
                </Link>
              )}
            </div>
          ))}
        </section>
      )}

      {taskOffices.length > 0 && (
        <section>
          <p className="t-kicker" style={{ margin: '16px 0 8px' }}>Offices</p>
          {taskOffices.map((o) => (
            <OfficeCardStatic key={o.id} office={o} locale={locale} />
          ))}
        </section>
      )}
    </div>
  )
}
