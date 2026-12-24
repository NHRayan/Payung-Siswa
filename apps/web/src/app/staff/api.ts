// Author: Nahid Hasan Rayan (NHR)
'use client'
// Staff data hooks over the existing /api/v1/staff routes. Every write sends expectedVersion.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export class StaffError extends Error { constructor(public code: string, message: string, public status: number) { super(message) } }

export async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { accept: 'application/json', ...(init?.body ? { 'content-type': 'application/json' } : {}) } })
  const body = (await res.json().catch(() => null)) as (T & { error?: { code: string; message: string } }) | null
  if (!res.ok) throw new StaffError(body?.error?.code ?? 'INTERNAL', body?.error?.message ?? 'Something went wrong.', res.status)
  return body as T
}

export interface Status { userId: string; roles: string[]; isAdmin: boolean; level: string; factorId: string | null }
export interface QueueItem { id: string; ref: string; type: string; category: string | null; subject: string; status: string; priority: string; ownerRole: string; ownerUserId: string | null; version: number; createdAt: string; studentName?: string | null; studentMatric?: string | null }
export interface StaffAppt { id: string; caseId: string; ref: string; status: string; version: number; topic: string; summary: string | null; typeTitle: string; startsAt: string | null; requestedAt: string }
export interface StaffCase extends QueueItem {
  updatedAt: string; closedAt: string | null; capacity: string; sensitivity: string
  student: { name: string | null; matric: string | null; locale: string | null; faculty?: string | null } | null
  events: { eventType: string; from: string | null; to: string | null; reason: string | null; actorRole: string; visibility: string; at: string }[]
  messages: { id: string; senderRole: string; body: string; visibility: string; at: string }[]
}

export const useStatus = () => useQuery({ queryKey: ['staff-status'], queryFn: () => call<Status>('/api/v1/staff/mfa/status') })
export const useQueue = (enabled: boolean) => useQuery({ queryKey: ['staff-queue'], enabled, queryFn: () => call<{ items: QueueItem[] }>('/api/v1/staff/queue').then((r) => r.items), refetchInterval: 30_000 })
export const useStaffAppts = (enabled: boolean) => useQuery({ queryKey: ['staff-appts'], enabled, queryFn: () => call<{ items: StaffAppt[] }>('/api/v1/staff/appointments').then((r) => r.items), refetchInterval: 30_000 })
export const useStaffCase = (id: string, enabled: boolean) => useQuery({ queryKey: ['staff-case', id], enabled, queryFn: () => call<StaffCase>(`/api/v1/staff/cases/${id}`) })

export function useStaffWrite(caseId: string) {
  const qc = useQueryClient()
  const done = () => { void qc.invalidateQueries({ queryKey: ['staff-case', caseId] }); void qc.invalidateQueries({ queryKey: ['staff-queue'] }); void qc.invalidateQueries({ queryKey: ['staff-appts'] }) }
  return useMutation({
    mutationFn: ({ path, body }: { path: string; body: unknown }) => call(path, { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: done,
    onError: done,
  })
}

export const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))
  return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`
}
export const klTime = (iso: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(iso))
