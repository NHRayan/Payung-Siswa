// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { AppointmentsScreen } from './AppointmentsScreen'

export const metadata = { title: 'Appointments — Payung' }

export default async function AppointmentsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <AppointmentsScreen />
}