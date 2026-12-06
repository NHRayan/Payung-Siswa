// Author: Nahid Hasan Rayan (NHR)
// My documents: the same screen students use when they first set up, so there is one place to add,
// scan or edit a document and every change updates the roadmap at once.
import { setRequestLocale } from 'next-intl/server'
import { AddDocumentsScreen } from '../welcome/documents/AddDocumentsScreen'

export const metadata = { title: 'My documents · Payung Siswa' }

export default async function DocumentsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ type?: string }> }) {
  const { locale } = await params
  const { type } = await searchParams
  setRequestLocale(locale)
  return <AddDocumentsScreen openType={type ?? null} manage />
}
