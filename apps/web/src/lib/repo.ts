// Author: Nahid Hasan Rayan (NHR)
'use client'
// LocalRepository: localStorage, zod-validated, versioned schema + migrations, quota-safe.
import { FACULTY_PROGRAMMES } from './faculty'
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
  blankPages: z.number().int().min(0).max(80).nullable().optional(),
})

export type Obligation = z.infer<typeof ObligationSchema>

/** Every programme Payung serves, MJIIT first then FAI (see lib/faculty.ts). */
export const PROGRAMME_CODES = [...FACULTY_PROGRAMMES.MJIIT, ...FACULTY_PROGRAMMES.FAI] as const
export const STUDY_STAGES = ['new', 'continuing', 'final'] as const

// Onboarding answers stay on this device until the profile migration is approved (plan §8.2).
const ProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(60),
  matricNo: z.string().trim().regex(/^[A-Z0-9]{6,12}$/),
  programme: z.enum(PROGRAMME_CODES),
  stage: z.enum(STUDY_STAGES),
  email: z.string().max(254).nullable().default(null),
  termsAcceptedAt: z.string().nullable().default(null),
  prefs: z.object({
    emailReminders: z.boolean().default(true),
    saveToAccount: z.boolean().default(true),
    askAi: z.boolean().default(true),
  }).default({ emailReminders: true, saveToAccount: true, askAi: true }),
})
export type Profile = z.infer<typeof ProfileSchema>

const CustomReminderSchema = z.object({
  id: z.string().max(40),
  date: DateStrSchema,
  time: z.string().regex(/^\d{2}:\d{2}$/),
  note: z.string().max(120),
})
export type CustomReminder = z.infer<typeof CustomReminderSchema>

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
  profile: ProfileSchema.nullable().default(null),
  renewalDone: z.array(z.string().max(40)).max(40).default([]),
  readyDone: z.array(z.string().max(40)).max(20).default([]),
  remindersOff: z.array(z.string().max(40)).max(20).default([]),
  customReminders: z.array(CustomReminderSchema).max(20).default([]),
  snoozedOn: z.string().nullable().default(null),
  catOn: z.boolean().default(true),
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
  profile: null,
  renewalDone: [],
  readyDone: [],
  remindersOff: [],
  customReminders: [],
  snoozedOn: null,
  catOn: true,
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

/** One record per document type: saving a passport again replaces the old passport. */
export function upsertObligation(input: { type: Obligation['type']; expiry: string; blankPages?: number | null }) {
  return updateStore((s) => {
    const now = new Date().toISOString()
    const existing = s.obligations.find((o) => o.type === input.type)
    const ob: Obligation = existing
      ? { ...existing, expiry: input.expiry, blankPages: input.blankPages ?? existing.blankPages ?? null, updatedAt: now, checkedAt: now }
      : {
          id: `${input.type}-${Math.random().toString(36).slice(2, 10)}`,
          type: input.type, expiry: input.expiry, label: null, blankPages: input.blankPages ?? null,
          createdAt: now, updatedAt: now, checkedAt: now,
        }
    const others = s.obligations.filter((o) => o.type !== input.type)
    return { ...s, obligations: [...others, ob].slice(0, 20) }
  })
}

export function setProfile(profile: Profile) {
  return updateStore((s) => ({ ...s, profile }))
}

function toggleIn(list: string[], id: string, on: boolean): string[] {
  const has = list.includes(id)
  if (on && !has) return [...list, id]
  if (!on && has) return list.filter((x) => x !== id)
  return list
}

export function setRenewalStep(id: string, done: boolean) {
  return updateStore((s) => ({ ...s, renewalDone: toggleIn(s.renewalDone, id, done) }))
}

export function setReadyItem(id: string, done: boolean) {
  return updateStore((s) => ({ ...s, readyDone: toggleIn(s.readyDone, id, done) }))
}

export function setReminderOn(id: string, on: boolean) {
  return updateStore((s) => ({ ...s, remindersOff: toggleIn(s.remindersOff, id, !on) }))
}

export function addCustomReminder(r: Omit<CustomReminder, 'id'>) {
  return updateStore((s) => ({
    ...s,
    customReminders: [...s.customReminders, { ...r, id: Math.random().toString(36).slice(2, 10) }].slice(-20),
  }))
}

export function removeCustomReminder(id: string) {
  return updateStore((s) => ({ ...s, customReminders: s.customReminders.filter((r) => r.id !== id) }))
}

export function snoozeNextStep(today: string) {
  return updateStore((s) => ({ ...s, snoozedOn: today }))
}

export const PRIVACY_VERSION = '2026-12-05'

export function setCatOn(on: boolean) {
  return updateStore((s) => ({ ...s, catOn: on }))
}
