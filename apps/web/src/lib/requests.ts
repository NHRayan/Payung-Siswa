// Author: Nahid Hasan Rayan (NHR)
'use client'
// One inbox for appointments, questions and letters, on the existing cases and appointments APIs.
import { facultyOf } from './faculty'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError, NetworkError } from './api'
import type { Profile } from './repo'

export interface CaseItem { id: string; ref: string; type: string; subject: string; status: string; createdAt: string; updatedAt: string }
export interface AppointmentItem {
  id: string; ref: string; status: string; version: number; topic: string; appointmentTypeId: string; typeTitle: string
  startsAt: string | null; endsAt: string | null; requestedAt: string; confirmedAt: string | null
}
export interface CaseDetail extends CaseItem {
  category: string | null; version: number; closedAt: string | null
  events: { eventType: string; from: string | null; to: string | null; reason: string | null; actorRole: string; at: string }[]
  messages: { id: string; senderRole: string; body: string; at: string }[]
}
export interface AppointmentType { id: string; destinationRole: 'utm_staff' | 'iss'; officeId: string | null; title: string; durationMin: number }
export interface Slot { id: string; startsAt: string; endsAt: string; placesLeft: number }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, { ...init, headers: { accept: 'application/json', ...(init?.body ? { 'content-type': 'application/json' } : {}), ...init?.headers } })
  } catch {
    throw new NetworkError()
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null
    throw new ApiError(body?.error?.code ?? 'INTERNAL', body?.error?.message ?? 'Something went wrong', res.status)
  }
  return (await res.json()) as T
}

export const newKey = () => `pk-${crypto.randomUUID()}`

export function useCases() {
  return useQuery({ queryKey: ['cases'], queryFn: () => call<{ items: CaseItem[] }>('/api/v1/cases').then((r) => r.items), retry: false })
}
export function useAppointments() {
  return useQuery({ queryKey: ['appointments'], queryFn: () => call<{ items: AppointmentItem[] }>('/api/v1/appointments').then((r) => r.items), retry: false })
}
export function useCase(id: string) {
  return useQuery({ queryKey: ['case', id], queryFn: () => call<CaseDetail>(`/api/v1/cases/${id}`), retry: false })
}
export function useAppointmentTypes() {
  return useQuery({ queryKey: ['appointment-types'], queryFn: () => call<{ items: AppointmentType[] }>('/api/v1/appointment-types').then((r) => r.items), retry: false })
}
export function useSlots(typeId: string | null) {
  return useQuery({
    queryKey: ['slots', typeId], enabled: Boolean(typeId), retry: false,
    queryFn: () => call<{ items: Slot[] }>(`/api/v1/appointment-types/${typeId}/slots`).then((r) => r.items),
  })
}

export function useOpenCase() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: { type: 'enquiry' | 'service_request'; routeTo: 'utm_staff' | 'iss'; category?: string; subject: string; body: string; idempotencyKey: string }) =>
      call<{ caseId: string; ref: string }>('/api/v1/cases', { method: 'POST', body: JSON.stringify(b) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['cases'] }),
  })
}
export function useBook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: { appointmentTypeId: string; slotId: string; topic: string; summary?: string; idempotencyKey: string }) =>
      call<{ appointmentId: string; caseId: string; ref: string }>('/api/v1/appointments', { method: 'POST', body: JSON.stringify(b) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['cases'] })
      void qc.invalidateQueries({ queryKey: ['appointments'] })
    },
  })
}
export function useReply(caseId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => call<{ id: string }>(`/api/v1/cases/${caseId}/messages`, { method: 'POST', body: JSON.stringify({ body }) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['case', caseId] }),
  })
}
export function useCancelAppointment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (a: { id: string; expectedVersion: number }) =>
      call<{ status: string }>(`/api/v1/appointments/${a.id}/cancel`, { method: 'POST', body: JSON.stringify({ expectedVersion: a.expectedVersion }) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['appointments'] })
      void qc.invalidateQueries({ queryKey: ['cases'] })
    },
  })
}

export type Kind = 'appointment' | 'question' | 'letter'
export function kindOf(c: { type: string; category?: string | null }): Kind {
  if (c.type === 'appointment') return 'appointment'
  if (c.type === 'service_request') return 'letter'
  return 'question'
}

/** What the student sees: never "booked" until staff confirm. */
export type ShownStatus = 'requested' | 'confirmed' | 'waiting' | 'inProgress' | 'done' | 'declined' | 'cancelled'
export function shownStatus(caseStatus: string, appt?: AppointmentItem): ShownStatus {
  if (appt) {
    if (appt.status === 'confirmed') return 'confirmed'
    if (appt.status === 'declined') return 'declined'
    if (appt.status === 'cancelled') return 'cancelled'
    if (appt.status === 'completed' || appt.status === 'no_show') return 'done'
    return 'requested'
  }
  if (caseStatus === 'awaiting_student') return 'waiting'
  if (caseStatus === 'in_progress' || caseStatus === 'triage') return 'inProgress'
  if (caseStatus === 'resolved' || caseStatus === 'closed') return 'done'
  return 'requested'
}
export const STATUS_TONE: Record<ShownStatus, 'ok' | 'soon' | 'late' | 'neutral' | 'info'> = {
  requested: 'info', confirmed: 'ok', waiting: 'soon', inProgress: 'info', done: 'neutral', declined: 'late', cancelled: 'neutral',
}

/** The lines a student explicitly shares with the office, shown to them before sending. */
export function sharedLines(p: Profile | null): string[] {
  if (!p) return []
  return [`Name: ${p.displayName}`, `Matric: ${p.matricNo}`, `Programme: ${p.programme}`, `Faculty: ${facultyOf(p.programme)}`]
}

export function errorKey(e: unknown): 'signin' | 'offline' | 'tooMany' | 'generic' {
  if (e instanceof NetworkError) return 'offline'
  if (e instanceof ApiError && e.status === 401) return 'signin'
  if (e instanceof ApiError && e.code === 'RATE_LIMITED') return 'tooMany'
  return 'generic'
}
