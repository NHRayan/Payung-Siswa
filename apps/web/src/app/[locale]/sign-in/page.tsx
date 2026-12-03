// Author: Nahid Hasan Rayan (NHR)
import { redirect } from 'next/navigation'

export default async function SignInAlias({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  redirect(`/${locale}/me/sign-in`)
}