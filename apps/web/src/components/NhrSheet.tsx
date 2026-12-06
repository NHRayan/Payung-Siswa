// Author: Nahid Hasan Rayan (NHR)
'use client'
// Ask NHR lives on its own page (/help). Anywhere in the app can open it with a question ready to send.
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import { useRouter } from '@/i18n/navigation'

export interface NhrContext {
  type: string
  expiry: string
  applyBy: string | null
  daysBeforeExpiry: number
}

interface NhrApi {
  /** Opens Ask NHR; a question, if given, waits in the input for the student to send. */
  open: (context: NhrContext | null, question?: string) => void
}

const NhrContextCtx = createContext<NhrApi>({ open: () => {} })

export function useNhr(): NhrApi {
  return useContext(NhrContextCtx)
}

export function NhrProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const open = useCallback((_context: NhrContext | null, question?: string) => {
    router.push(question ? { pathname: '/help', query: { q: question } } : '/help')
  }, [router])
  const api = useMemo(() => ({ open }), [open])
  return <NhrContextCtx.Provider value={api}>{children}</NhrContextCtx.Provider>
}
