// Author: Nahid Hasan Rayan (NHR)
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'
import { pick } from '@payung/contract'
import { apiServer } from '@/lib/serverData'
import { BackLink } from '@/components/BackLink'
import { OfficeCardStatic } from '@/components/OfficeCardStatic'

export default async function OfficeDetailPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params
  setRequestLocale(locale)
  const offices = await apiServer.offices()
  const office = offices.find((o) => o.id === id)
  if (!office) notFound()

  return (
    <div className="content">
      <BackLink href="/help" />
      <OfficeCardStatic office={office} locale={locale} />
      <p className="t-small txt-secondary" style={{ marginTop: 8 }}>
        {pick(office.name, locale as 'en')} — {office.campus}
      </p>
    </div>
  )
}
