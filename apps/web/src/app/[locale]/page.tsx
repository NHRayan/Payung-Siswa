// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import Landing from '@/components/marketing/Landing'

export const metadata = {
  title: 'Payung Siswa · Know what to do next',
  description: 'Your student pass, insurance and passport dates in one calm plan, with every document, fee and office in the right order. For international students at UTM Kuala Lumpur.',
}

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <Landing locale={locale} />
}
