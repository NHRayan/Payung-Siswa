// Author: Nahid Hasan Rayan (NHR)
import { redirect } from 'next/navigation'

export default async function LegacySignIn({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  redirect(`/${locale}/sign-in?mode=signin`)
}
