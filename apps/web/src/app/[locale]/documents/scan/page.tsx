// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { ScanScreen } from './ScanScreen'

export const metadata = { title: 'Scan a document · Payung Siswa' }

const SAFE_RETURN = new Set(['/welcome/documents', '/documents', '/home'])

export default async function ScanPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ type?: string; from?: string }>
}) {
  const { locale } = await params
  const { type, from } = await searchParams
  setRequestLocale(locale)
  return <ScanScreen type={type ?? 'student_pass'} returnTo={from && SAFE_RETURN.has(from) ? from : '/welcome/documents'} />
}
