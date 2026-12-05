// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { TermsPrivacy } from '@/components/legal/TermsPrivacy'

export const metadata = { title: 'Terms of Use · Payung Siswa' }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <TermsPrivacy locale={locale} kind="terms" />
}
