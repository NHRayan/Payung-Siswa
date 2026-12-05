// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { FeedbackScreen } from './FeedbackScreen'

export const metadata = { title: 'Send feedback · Payung Siswa' }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <FeedbackScreen />
}
