// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { DocumentsScreen } from './DocumentsScreen'

export const metadata = { title: 'Documents — Payung' }

export default async function DocumentsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <DocumentsScreen />
}