// Author: Nahid Hasan Rayan (NHR)
'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from './Toast'
import { OfflineProvider } from './Offline'
import { NhrProvider } from './NhrSheet'
import { enableMocks } from '@/lib/mock/browser'

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 60_000 },
        },
      }),
  )
  const [ready, setReady] = useState(false)

  useEffect(() => {
    // Mock-first: MSW intercepts the API when ?mock is present (no database needed).
    enableMocks().finally(() => setReady(true))
  }, [])

  return (
    <QueryClientProvider client={client}>
      <OfflineProvider>
        <ToastProvider>
          <NhrProvider>{ready || typeof window === 'undefined' ? children : null}</NhrProvider>
        </ToastProvider>
      </OfflineProvider>
    </QueryClientProvider>
  )
}
