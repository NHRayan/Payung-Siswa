// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { PasswordScreen } from './PasswordScreen'

export const metadata = { title: 'Password · Payung Siswa' }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <PasswordScreen />
}
