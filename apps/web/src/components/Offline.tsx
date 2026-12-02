// Author: Nahid Hasan Rayan (NHR)
'use client'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setOfflineSeen } from '@/lib/repo'

interface OfflineApi {
  offline: boolean
  firstOfflineMoment: boolean
  clearFirstOfflineMoment: () => void
}

const OfflineContext = createContext<OfflineApi>({ offline: false, firstOfflineMoment: false, clearFirstOfflineMoment: () => {} })

export function useOffline(): OfflineApi {
  return useContext(OfflineContext)
}

export function OfflineProvider({ children }: { children: ReactNode }) {
  const [offline, setOffline] = useState(false)
  const [first, setFirst] = useState(false)

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine)
    sync()
    window.addEventListener('online', sync)
    window.addEventListener('offline', () => {
      sync()
      // Full-width banner for the first offline moment per session, auto-dismisses.
      setFirst(true)
      setOfflineSeen()
      setTimeout(() => setFirst(false), 5000)
    })
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
    }
  }, [])

  const api = useMemo(
    () => ({ offline, firstOfflineMoment: first, clearFirstOfflineMoment: () => setFirst(false) }),
    [offline, first],
  )
  return <OfflineContext.Provider value={api}>{children}</OfflineContext.Provider>
}
