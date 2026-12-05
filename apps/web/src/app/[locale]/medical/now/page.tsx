// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { CareNowScreen } from './CareNowScreen'

export const metadata = { title: 'Care now · Payung Siswa' }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <CareNowScreen />
}
