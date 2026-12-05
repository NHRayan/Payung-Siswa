// Author: Nahid Hasan Rayan (NHR)
import { redirect } from 'next/navigation'

// Appointments now live in the Requests inbox with questions and letters.
export default async function AppointmentsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  redirect(`/${locale}/requests`)
}
