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
  useEffect(() => {
    // Mock-first preview: MSW intercepts the API when ?mock is present (no database needed).
    // Children render on the first pass so server and client markup match; any request that
    // raced the worker is simply fetched again once the mocks are listening.
    void enableMocks().then((on) => { if (on) void client.resetQueries() })
  }, [client])

  return (
    <QueryClientProvider client={client}>
      <OfflineProvider>
        <ToastProvider>
          <NhrProvider>{children}</NhrProvider>
        </ToastProvider>
      </OfflineProvider>
    </QueryClientProvider>
  )
}
