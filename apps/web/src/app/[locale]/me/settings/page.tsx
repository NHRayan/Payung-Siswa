// Author: Nahid Hasan Rayan (NHR)
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { SettingsScreen } from './SettingsScreen'

export const metadata = { title: 'Settings — Payung' }

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  void getTranslations
  return <SettingsScreen locale={locale} />
}
