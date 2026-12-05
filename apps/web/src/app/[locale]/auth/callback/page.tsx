// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { CallbackScreen } from './CallbackScreen'

export const metadata = { title: 'Signing in · Payung Siswa', robots: { index: false } }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <CallbackScreen />
}
