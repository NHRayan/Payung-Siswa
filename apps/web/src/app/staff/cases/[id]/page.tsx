// Author: Nahid Hasan Rayan (NHR)
import { CaseScreen } from './CaseScreen'

export const metadata = { title: 'Request · Payung workspace' }
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <CaseScreen id={id} />
}
