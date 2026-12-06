// Author: Nahid Hasan Rayan (NHR)
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'
import { ACADEMIC_SECTIONS, type AcademicSection } from '@/lib/campus'
import { SectionScreen } from './SectionScreen'

export const metadata = { title: 'Academic · Payung Siswa' }

export default async function Page({ params }: { params: Promise<{ locale: string; section: string }> }) {
  const { locale, section } = await params
  if (!ACADEMIC_SECTIONS.includes(section as AcademicSection)) notFound()
  setRequestLocale(locale)
  return <SectionScreen section={section as AcademicSection} />
}
