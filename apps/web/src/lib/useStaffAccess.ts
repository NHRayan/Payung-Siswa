// Author: Nahid Hasan Rayan (NHR)
'use client'
// Whether the signed-in account also has workspace access (staff, Society representative or admin).
// One quiet check per browser session; students get a 403 and see nothing extra.
import { useEffect, useState } from 'react'

const KEY = 'payung-staff-role'
export type StaffRole = 'admin' | 'iss' | 'staff' | null

export function useStaffAccess(): StaffRole {
  const [role, setRole] = useState<StaffRole>(null)
  useEffect(() => {
    try {
      const cached = window.sessionStorage.getItem(KEY)
      if (cached !== null) { setRole((cached || null) as StaffRole); return }
    } catch { /* private mode */ }
    let live = true
    fetch('/api/v1/staff/mfa/status', { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: { isAdmin: boolean; roles: string[] } | null) => {
        const r: StaffRole = !s ? null : s.isAdmin ? 'admin' : s.roles.includes('iss') ? 'iss' : 'staff'
        try { window.sessionStorage.setItem(KEY, r ?? '') } catch { /* private mode */ }
        if (live) setRole(r)
      })
      .catch(() => undefined)
    return () => { live = false }
  }, [])
  return role
}
