// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { AcademicScreen } from './AcademicScreen'

export const metadata = { title: 'Academic · Payung Siswa' }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <AcademicScreen />
}
