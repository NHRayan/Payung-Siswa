// Author: Nahid Hasan Rayan (NHR)
'use client'
// Bottom-center on phone above the tab bar, top-right on desktop. aria-live polite. Carries an action when one exists.
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'

export interface ToastOptions {
  message: string
  action?: { label: string; onClick: () => void }
  error?: boolean
}

interface ToastApi {
  show: (opts: ToastOptions) => void
}

const ToastContext = createContext<ToastApi>({ show: () => {} })

export function useToast(): ToastApi {
  return useContext(ToastContext)
}

let idCounter = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Array<ToastOptions & { id: number }>>([])
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: number) => {
    setToasts((ts) => ts.filter((t) => t.id !== id))
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
  }, [])

  const show = useCallback((opts: ToastOptions) => {
    const id = ++idCounter
    setToasts((ts) => [...ts.slice(-2), { ...opts, id }])
    if (!opts.error) {
      timers.current.set(id, setTimeout(() => dismiss(id), 5000))
    }
  }, [dismiss])

  const api = useMemo(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-region" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast" role={t.error ? 'alert' : 'status'}>
            <span className="t-small" style={{ flex: 1 }}>{t.message}</span>
            {t.action && (
              <button
                className="btn btn-link t-small"
                style={{ color: 'var(--brand-tint)', minHeight: 32, padding: '4px 8px' }}
                onClick={() => {
                  t.action?.onClick()
                  dismiss(t.id)
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
