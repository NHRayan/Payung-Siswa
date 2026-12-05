// Author: Nahid Hasan Rayan (NHR)
import { setRequestLocale } from 'next-intl/server'
import { RoadmapScreen } from './RoadmapScreen'

export const metadata = { title: 'Your renewal roadmap · Payung Siswa' }

export default async function RoadmapPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <RoadmapScreen />
}
