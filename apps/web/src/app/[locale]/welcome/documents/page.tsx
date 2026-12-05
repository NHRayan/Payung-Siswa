// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { AddDocumentsScreen } from './AddDocumentsScreen'

export const metadata = { title: 'Add your documents · Payung Siswa' }

export default async function AddDocumentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ type?: string }>
}) {
  const { locale } = await params
  const { type } = await searchParams
  setRequestLocale(locale)
  return <AddDocumentsScreen openType={type ?? null} />
}
