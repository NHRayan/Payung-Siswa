// Author: Nahid Hasan Rayan (NHR)
import type { Locale } from '@payung/contract'
import { setRequestLocale } from 'next-intl/server'
import PayungLanding from '@/components/marketing/PayungLanding'

export const metadata = {
  title: 'Payung Siswa — Your student journey, under one roof',
  description: 'A clearer way to navigate student life. Bring your next steps, documents and support together in one focused student workspace.',
}

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <PayungLanding locale={locale as Locale} />
}
