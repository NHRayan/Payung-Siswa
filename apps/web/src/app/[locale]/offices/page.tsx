// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { OfficesScreen } from './OfficesScreen'

export const metadata = { title: 'Offices · Payung Siswa' }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <OfficesScreen />
}
