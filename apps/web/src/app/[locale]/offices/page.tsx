// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { apiServer } from '@/lib/serverData'
import { OfficeCardStatic } from '@/components/OfficeCardStatic'
import { BackLink } from '@/components/BackLink'

export default async function OfficesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const offices = await apiServer.offices()

  return (
    <div className="content">
      <BackLink href="/help" />
      <h1 className="t-h1" style={{ marginBottom: 16 }}>Offices</h1>
      {offices.map((o) => (
        <OfficeCardStatic key={o.id} office={o} locale={locale} />
      ))}
    </div>
  )
}
