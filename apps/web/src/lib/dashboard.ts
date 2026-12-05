// Author: Nahid Hasan Rayan (NHR)
import { OBLIGATION_TYPES } from '@payung/contract'
import { obligationDays } from './format'

export const EXPIRING_DAYS = 60

interface Dated { type: string; expiry: string }

export function readiness(obligations: Dated[], today: string) {
  let valid = 0
  let expiring = 0
  let expired = 0
  for (const o of obligations) {
    const d = obligationDays(o.expiry, today)
    if (d < 0) expired++
    else if (d <= EXPIRING_DAYS) expiring++
    else valid++
  }
  const have = new Set(obligations.map((o) => o.type))
  return { valid, expiring, expired, missing: OBLIGATION_TYPES.filter((t) => !have.has(t)).length }
}

export function pickPrimary<T extends Dated>(obligations: T[]): T | null {
  const passes = obligations.filter((o) => o.type === 'student_pass')
  const pool = passes.length ? passes : obligations
  return [...pool].sort((a, b) => a.expiry.localeCompare(b.expiry))[0] ?? null
}

export function alertLevel(daysToExpiry: number | null, daysToApplyBy: number | null): 'none' | 'soon' | 'late' {
  if (daysToExpiry !== null && daysToExpiry < 0) return 'late'
  if (daysToApplyBy !== null && daysToApplyBy < 0) return 'late'
  if (daysToApplyBy !== null && daysToApplyBy <= 14) return 'soon'
  return 'none'
}
