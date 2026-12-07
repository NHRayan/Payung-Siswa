// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { AccountScreen } from './AccountScreen'

export const metadata = { title: 'Sign in · Payung Siswa' }

export default async function SignInPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ mode?: string; error?: string; staff?: string; reauth?: string }>
}) {
  const { locale } = await params
  const { mode, error, staff, reauth } = await searchParams
  setRequestLocale(locale)
  const staffFlow = staff === '1' || reauth === '1'
  return <AccountScreen locale={locale} mode={mode === 'signin' || staffFlow ? 'signin' : 'create'} linkError={error === 'link'} staff={staffFlow} reauth={reauth === '1'} />
}
