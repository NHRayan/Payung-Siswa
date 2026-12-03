// Author: Nahid Hasan Rayan (NHR)
'use client'
// LocalRepository: localStorage, zod-validated, versioned schema + migrations, quota-safe.
import { z } from 'zod'
import { DateStrSchema, ObligationTypeSchema, JourneyStepsSchema } from '@payung/contract'

export const STORE_VERSION = 2

const ObligationSchema = z.object({
  id: z.string(),
  type: ObligationTypeSchema,
  expiry: DateStrSchema,
  label: z.string().max(80).nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  checkedAt: z.string().nullable(),
  journey: z.object({ emgsPercent: z.number().int().min(0).max(100).nullable() }).optional(),
  steps: z.array(JourneyStepsSchema).optional(),
})

export type Obligation = z.infer<typeof ObligationSchema>

const StoreSchema = z.object({
  version: z.literal(STORE_VERSION),
  obligations: z.array(ObligationSchema).max(20),
  consent: z.object({
    analytics: z.boolean().default(false),
    assistantContext: z.boolean().default(false),
    privacyVersion: z.string().default(''),
  }),
  kitProgress: z.record(z.string(), z.array(z.string())),
  firstResultAt: z.string().nullable(),
  offlineSeen: z.boolean().default(false),
})

export type Store = z.infer<typeof StoreSchema>
export type Consent = Store['consent']

const EMPTY: Store = {
  version: STORE_VERSION,
  obligations: [],
  consent: { analytics: false, assistantContext: false, privacyVersion: '' },
  kitProgress: {},
  firstResultAt: null,
  offlineSeen: false,
}

const KEY = 'payung-store'
let cachedRaw: string | null | undefined = undefined
let cachedSnapshot: Store = EMPTY

function migrate(raw: unknown): Store {
  if (typeof raw !== 'object' || raw === null) return { ...EMPTY }
  const data = raw as Record<string, unknown>
  if (data.version === 1) {
    // v1 stored obligations as {type, expiry}[] without ids
    const olds = Array.isArray(data.obligations) ? data.obligations : []
    data.obligations = olds.map((o, i) => ({
      id: `mig-${i}-${(o as { type?: string }).type ?? 'student_pass'}`,
      type: (o as { type: string }).type,
      expiry: (o as { expiry: string }).expiry,
      label: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      checkedAt: null,
    }))
    data.version = STORE_VERSION
  }
  return StoreSchema.parse({ ...EMPTY, ...data, version: STORE_VERSION })
}

export function readStore(): Store {
  if (typeof window === 'undefined') return EMPTY
  try {
    const raw = window.localStorage.getItem(KEY)
    // useSyncExternalStore requires referentially stable snapshots until storage changes.
    if (raw === cachedRaw) return cachedSnapshot
    cachedRaw = raw
    cachedSnapshot = raw ? migrate(JSON.parse(raw)) : EMPTY
    return cachedSnapshot
  } catch {
    cachedRaw = undefined
    cachedSnapshot = EMPTY
    return cachedSnapshot
  }
}

function writeStore(next: Store): { ok: boolean; error?: string } {
  if (typeof window === 'undefined') return { ok: false }
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
    return { ok: true }
  } catch (e) {
    // Quota-safe: keep the previous state readable, surface failure to the caller.
    return { ok: false, error: e instanceof Error ? e.message : 'quota' }
  }
}

const listeners = new Set<() => void>()
function emit() {
  listeners.forEach((l) => l())
}

export function subscribeStore(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function updateStore(fn: (s: Store) => Store): { ok: boolean; error?: string } {
  const next = fn(readStore())
  const result = writeStore(next)
  if (result.ok) emit()
  return result
}

export function clearStore() {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(KEY)
  emit()
}

export function addObligation(input: { type: Obligation['type']; expiry: string; label?: string | null }): { ok: boolean; error?: string } {
  return updateStore((s) => {
    const now = new Date().toISOString()
    const ob: Obligation = {
      id: `${input.type}-${input.expiry}-${Math.random().toString(36).slice(2, 8)}`,
      type: input.type, expiry: input.expiry, label: input.label ?? null,
      createdAt: now, updatedAt: now, checkedAt: now,
    }
    const obligations = [...s.obligations, ob].slice(0, 20)
    return { ...s, obligations }
  })
}

export function removeObligation(id: string) {
  return updateStore((s) => ({ ...s, obligations: s.obligations.filter((o) => o.id !== id) }))
}

export function setCheckedAt(id: string) {
  return updateStore((s) => ({
    ...s,
    obligations: s.obligations.map((o) => (o.id === id ? { ...o, checkedAt: new Date().toISOString() } : o)),
  }))
}

export function setConsent(patch: Partial<Consent>) {
  return updateStore((s) => ({ ...s, consent: { ...s.consent, ...patch } }))
}

export function setFirstResult() {
  return updateStore((s) => (s.firstResultAt ? s : { ...s, firstResultAt: new Date().toISOString() }))
}

export function setOfflineSeen() {
  return updateStore((s) => (s.offlineSeen ? s : { ...s, offlineSeen: true }))
}

export function setKitProgress(kitId: string, doneKeys: string[]) {
  return updateStore((s) => ({ ...s, kitProgress: { ...s.kitProgress, [kitId]: doneKeys } }))
}
