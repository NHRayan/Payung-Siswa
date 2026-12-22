// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { ConcernScreen } from './ConcernScreen'

export const metadata = { title: 'Raise a concern · Payung Siswa' }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <ConcernScreen />
}
