// Author: Nahid Hasan Rayan (NHR)
import { Suspense } from 'react'
import { AskScreen } from './AskScreen'

export const metadata = { title: 'Ask NHR · Payung Siswa' }

export default function HelpPage() {
  return (
    <Suspense>
      <AskScreen />
    </Suspense>
  )
}
