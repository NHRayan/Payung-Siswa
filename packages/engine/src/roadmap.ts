// Author: Nahid Hasan Rayan (NHR)
// Student pass renewal roadmap. Pure date math from the UTM KL renewal checklist:
// start 3 months before expiry, submit by 2 months before, apply more than 1.5 months
// before (45 days) to avoid the Special Pass, reminder one week before the start.
import { parseDay, formatDay, isValidDay, wholeMonthsBetween } from './dates'

export interface RenewalDates {
  expiry: string
  reminder: string
  start: string
  target: string
  lastDay: string
}

export type RenewalPhase = 'before_start' | 'started' | 'past_target' | 'past_last_day' | 'expired'

export interface RenewalCountdown {
  phase: RenewalPhase
  /** Days until the date that matters in this phase. 0 means today. */
  days: number
  /** The date being counted down to. */
  until: string
}

export type RenewalWarning =
  | { kind: 'insurance_ends_before_target'; insuranceExpiry: string }
  | { kind: 'passport_validity_short'; monthsAtTarget: number }
  | { kind: 'passport_pages_low'; blankPages: number }

export const RENEWAL_RULES = {
  startMonthsBefore: 3,
  targetMonthsBefore: 2,
  lastDayDaysBefore: 45,
  reminderDaysBeforeStart: 7,
  passportMinMonths: 18,
  passportMinBlankPages: 7,
} as const

const RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Calendar month arithmetic. The day is clamped to the end of a shorter month (31 May minus 3 months is 28 or 29 Feb). */
export function addMonths(day: string, months: number): string {
  const g = RE.exec(day)
  if (!g || !isValidDay(day)) throw new RangeError(`invalid date: ${day}`)
  const y = Number(g[1]), m = Number(g[2]), d = Number(g[3])
  const total = y * 12 + (m - 1) + months
  const ny = Math.floor(total / 12)
  const nm = total - ny * 12 + 1
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate()
  const nd = Math.min(d, last)
  return `${String(ny).padStart(4, '0')}-${String(nm).padStart(2, '0')}-${String(nd).padStart(2, '0')}`
}

export function renewalDates(expiry: string): RenewalDates {
  const e = parseDay(expiry)
  const start = addMonths(expiry, -RENEWAL_RULES.startMonthsBefore)
  return {
    expiry,
    start,
    reminder: formatDay(parseDay(start) - RENEWAL_RULES.reminderDaysBeforeStart),
    target: addMonths(expiry, -RENEWAL_RULES.targetMonthsBefore),
    lastDay: formatDay(e - RENEWAL_RULES.lastDayDaysBefore),
  }
}

export function renewalCountdown(d: RenewalDates, today: string): RenewalCountdown {
  const t = parseDay(today)
  const steps: [RenewalPhase, string][] = [
    ['before_start', d.start],
    ['started', d.target],
    ['past_target', d.lastDay],
    ['past_last_day', d.expiry],
  ]
  for (const [phase, until] of steps) {
    if (t < parseDay(until) || (phase !== 'before_start' && t === parseDay(until))) {
      return { phase, days: parseDay(until) - t, until }
    }
  }
  return { phase: 'expired', days: t - parseDay(d.expiry), until: d.expiry }
}

export function renewalWarnings(input: {
  dates: RenewalDates
  insuranceExpiry?: string | null
  passportExpiry?: string | null
  passportBlankPages?: number | null
}): RenewalWarning[] {
  const out: RenewalWarning[] = []
  const { dates } = input
  if (input.insuranceExpiry && isValidDay(input.insuranceExpiry) && parseDay(input.insuranceExpiry) < parseDay(dates.target)) {
    out.push({ kind: 'insurance_ends_before_target', insuranceExpiry: input.insuranceExpiry })
  }
  if (input.passportExpiry && isValidDay(input.passportExpiry)) {
    const months = wholeMonthsBetween(dates.target, input.passportExpiry)
    if (months <= RENEWAL_RULES.passportMinMonths) out.push({ kind: 'passport_validity_short', monthsAtTarget: months })
  }
  if (typeof input.passportBlankPages === 'number' && input.passportBlankPages <= RENEWAL_RULES.passportMinBlankPages) {
    out.push({ kind: 'passport_pages_low', blankPages: input.passportBlankPages })
  }
  return out
}
