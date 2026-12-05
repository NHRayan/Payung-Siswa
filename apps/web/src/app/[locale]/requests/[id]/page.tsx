// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { RequestDetailScreen } from './RequestDetailScreen'

export const metadata = { title: 'Request · Payung Siswa' }

export default async function Page({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params
  setRequestLocale(locale)
  return <RequestDetailScreen id={id} />
}
