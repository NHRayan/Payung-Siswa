// Author: Nahid Hasan Rayan (NHR)
import { Suspense } from 'react'
import { setRequestLocale } from 'next-intl/server'
import { PlanScreen } from './PlanScreen'

export const metadata = { title: 'My journey · Payung Siswa' }

export default async function PlanPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <Suspense><PlanScreen /></Suspense>
}
