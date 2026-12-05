// Author: Nahid Hasan Rayan (NHR)
'use client'
import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

export function StaffProviders({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: true, staleTime: 15_000 } } }))
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
