// Author: Nahid Hasan Rayan (NHR)
// Student pass renewal: the steps, the counter checklist and the next-step choice.
// Dates come from @payung/engine only; copy lives in messages under "journey".
import { renewalDates, renewalCountdown, renewalWarnings, addDays, diffDays, wholeMonthsBetween, type RenewalDates, type RenewalCountdown, type RenewalWarning } from '@payung/engine'
import type { Obligation, Store } from './repo'

export const SOURCES = {
  renewal: 'https://registrar.utm.my/kl/?p=12373',
  faq: 'https://registrar.utm.my/kl/wp-content/uploads/sites/459/2025/11/FAQ-UTMI-@-UTMKL-Services.pdf',
  counterHours: 'https://registrar.utm.my/kl/?p=11793',
  collection: 'https://international.utm.my/?p=55518',
  insurance: 'https://international.utm.my/insurance-i-kad-renewal/',
  emgsDocs: 'https://visa.educationmalaysia.gov.my/guidelines/required-documents',
  payhub: 'https://payhub.utm.my',
  myutm: 'https://my.utm.my/login',
  letterForm: 'https://docs.google.com/forms/d/e/1FAIpQLSdMNZPreqvP9AOvMrvH5M3zEAf7Pv7SQQIFEWqoHyahmJT1QQ/viewform',
  utmiMap: 'https://www.google.com/maps/search/?api=1&query=Menara%20Razak%20UTM%20Kuala%20Lumpur',
  mjiitMap: 'https://www.google.com/maps/search/?api=1&query=MJIIT%20UTM%20Kuala%20Lumpur',
} as const

export type Phase = 'prepare' | 'pay' | 'collect'
export type StepId =
  | 'passport_check' | 'passport_copies' | 'photos' | 'insurance' | 'letters'
  | 'myutm_docs' | 'pay_fee' | 'submit' | 'emgs_fee' | 'collect'

export interface StepDef {
  id: StepId
  phase: Phase
  /** Which date the step should be done by, if any. */
  dueBy: 'start' | 'target' | 'after_submit' | null
  source: string
  where: 'utmi' | 'mjiit' | 'online' | 'emgs' | null
}

export const STEPS: StepDef[] = [
  { id: 'passport_check', phase: 'prepare', dueBy: 'start', source: SOURCES.renewal, where: null },
  { id: 'passport_copies', phase: 'prepare', dueBy: 'start', source: SOURCES.renewal, where: null },
  { id: 'photos', phase: 'prepare', dueBy: 'start', source: SOURCES.renewal, where: null },
  { id: 'insurance', phase: 'prepare', dueBy: 'start', source: SOURCES.insurance, where: 'emgs' },
  { id: 'letters', phase: 'prepare', dueBy: 'start', source: SOURCES.renewal, where: 'mjiit' },
  { id: 'myutm_docs', phase: 'prepare', dueBy: 'start', source: SOURCES.renewal, where: 'online' },
  { id: 'pay_fee', phase: 'pay', dueBy: 'target', source: SOURCES.renewal, where: 'online' },
  { id: 'submit', phase: 'pay', dueBy: 'target', source: SOURCES.renewal, where: 'utmi' },
  { id: 'emgs_fee', phase: 'pay', dueBy: 'after_submit', source: SOURCES.renewal, where: 'emgs' },
  { id: 'collect', phase: 'collect', dueBy: 'after_submit', source: SOURCES.collection, where: 'utmi' },
]

/** In the order the counter checks them. */
export const READY_ITEMS = [
  'passport_original', 'passport_copies', 'photos', 'verification_letter',
  'attendance_letter', 'registration_slip', 'results', 'fee_receipt',
] as const
export type ReadyItem = (typeof READY_ITEMS)[number]

export type DocKey = 'student_pass' | 'passport' | 'insurance' | 'ikad'
export const REQUIRED_DOCS: DocKey[] = ['student_pass', 'passport', 'insurance']
export const ALL_DOCS: DocKey[] = ['student_pass', 'passport', 'insurance', 'ikad']

export type Tone = 'ok' | 'soon' | 'late' | 'neutral'

export interface DocHealth {
  key: DocKey
  tone: Tone
  /** Message key under journey.health */
  status: 'add' | 'nothing' | 'starts_soon' | 'renewing' | 'act_now' | 'fine' | 'expired'
  expiry: string | null
  monthsLeft: number | null
  blankPages: number | null
}

export interface Plan {
  dates: RenewalDates
  countdown: RenewalCountdown
  warnings: RenewalWarning[]
  nextStep: StepId | null
  doneCount: number
  dueDate: (s: StepDef) => string | null
}

export function findDoc(store: Store, key: DocKey): Obligation | undefined {
  return store.obligations.find((o) => o.type === key)
}

export function buildPlan(store: Store, today: string): Plan | null {
  const pass = findDoc(store, 'student_pass')
  if (!pass) return null
  const dates = renewalDates(pass.expiry)
  const passport = findDoc(store, 'passport')
  const insurance = findDoc(store, 'insurance')
  const warnings = renewalWarnings({
    dates,
    insuranceExpiry: insurance?.expiry ?? null,
    passportExpiry: passport?.expiry ?? null,
    passportBlankPages: passport?.blankPages ?? null,
  })
  const done = new Set(store.renewalDone)
  const dueDate = (s: StepDef) => (s.dueBy === 'start' ? dates.start : s.dueBy === 'target' ? dates.target : null)
  return {
    dates,
    countdown: renewalCountdown(dates, today),
    warnings,
    nextStep: pickNextStep(done, dates, warnings, today),
    doneCount: STEPS.filter((s) => done.has(s.id)).length,
    dueDate,
  }
}

/**
 * The single most useful action. Lead times decide: insurance that lapses before the target
 * comes first, letters need three working days so they lead once the start is two weeks out,
 * otherwise the first step not yet done in journey order.
 */
export function pickNextStep(done: Set<string>, dates: RenewalDates, warnings: RenewalWarning[], today: string): StepId | null {
  if (warnings.some((w) => w.kind === 'insurance_ends_before_target') && !done.has('insurance')) return 'insurance'
  if (!done.has('letters') && diffDays(dates.start, today) <= 14) return 'letters'
  const first = STEPS.find((s) => !done.has(s.id))
  return first?.id ?? null
}

export function docHealth(store: Store, today: string): DocHealth[] {
  const pass = findDoc(store, 'student_pass')
  const plan = pass ? renewalDates(pass.expiry) : null
  return ALL_DOCS.map((key) => {
    const doc = findDoc(store, key)
    const base = { key, expiry: doc?.expiry ?? null, monthsLeft: null as number | null, blankPages: doc?.blankPages ?? null }
    if (!doc) return { ...base, tone: key === 'ikad' ? 'neutral' : 'soon', status: key === 'ikad' ? 'nothing' : 'add' } as DocHealth
    if (doc.expiry < today) return { ...base, tone: 'late', status: 'expired' }
    if (key === 'student_pass' && plan) {
      if (today < addDays(plan.start, -30)) return { ...base, tone: 'ok', status: 'nothing' }
      if (today < plan.start) return { ...base, tone: 'soon', status: 'starts_soon' }
      if (today <= plan.lastDay) return { ...base, tone: 'soon', status: 'renewing' }
      return { ...base, tone: 'late', status: 'act_now' }
    }
    if (key === 'insurance') {
      const soon = plan ? doc.expiry < plan.target : diffDays(doc.expiry, today) <= 30
      return { ...base, tone: soon ? 'late' : 'ok', status: soon ? 'act_now' : 'nothing' }
    }
    if (key === 'passport') {
      const monthsLeft = wholeMonthsBetween(today, doc.expiry)
      const short = plan ? wholeMonthsBetween(plan.target, doc.expiry) <= 18 : monthsLeft <= 18
      const pagesLow = typeof doc.blankPages === 'number' && doc.blankPages <= 7
      return { ...base, monthsLeft, tone: short || pagesLow ? 'late' : 'ok', status: short || pagesLow ? 'act_now' : 'fine' }
    }
    return { ...base, tone: 'ok', status: 'nothing' }
  })
}

export function requiredDocsDone(store: Store): number {
  return REQUIRED_DOCS.filter((k) => findDoc(store, k)).length
}
