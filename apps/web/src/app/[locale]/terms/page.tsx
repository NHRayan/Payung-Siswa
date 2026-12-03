// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { PortalLegal } from '@/components/PortalLegal'

export const metadata = { title: 'Terms of use — Payung' }

export default async function TermsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <PortalLegal kind="terms" locale={locale} />
}