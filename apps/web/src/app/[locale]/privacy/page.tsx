// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { PortalLegal } from '@/components/PortalLegal'

export const metadata = { title: 'Privacy summary — Payung' }

export default async function PublicPrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <PortalLegal kind="privacy" locale={locale} />
}