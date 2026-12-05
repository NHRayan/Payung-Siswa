// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { AboutScreen } from './AboutScreen'

export const metadata = { title: 'About you · Payung Siswa' }

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <AboutScreen locale={locale} />
}
