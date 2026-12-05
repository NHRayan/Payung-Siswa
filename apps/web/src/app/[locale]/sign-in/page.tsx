// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { AccountScreen } from './AccountScreen'

export const metadata = { title: 'Create your account · Payung Siswa' }

export default async function SignInPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ mode?: string; error?: string }>
}) {
  const { locale } = await params
  const { mode, error } = await searchParams
  setRequestLocale(locale)
  return <AccountScreen locale={locale} mode={mode === 'signin' ? 'signin' : 'create'} linkError={error === 'link'} />
}
