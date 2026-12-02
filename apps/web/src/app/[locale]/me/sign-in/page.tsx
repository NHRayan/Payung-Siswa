// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { SignInScreen } from './SignInScreen'

export const metadata = { title: 'Sign in — Payung' }

export default async function SignInPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <SignInScreen locale={locale} />
}
