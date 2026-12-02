// Author: Nahid Hasan Rayan (NHR)
import { redirect } from 'next/navigation'

// Landing / redirects into /en etc. (proxy handles Accept-Language; here we default deterministically).
export default function RootPage() {
  redirect('/en')
}
