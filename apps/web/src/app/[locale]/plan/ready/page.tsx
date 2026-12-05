// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { ReadyScreen } from './ReadyScreen'

export const metadata = { title: 'Ready to submit · Payung Siswa' }

export default async function ReadyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <ReadyScreen />
}
