// Author: Nahid Hasan Rayan (NHR)
import type { CheckInput, CheckResult, ProofEntry, ReasonCode, RuleSet, FineWindow } from '@payung/contract'
import { parseDay, formatDay, wholeMonthsBetween } from './dates'

type Money = { minMyr: number; maxMyr: number }

function ruleVerified(rs: RuleSet, id: string): boolean {
  return rs.rules.some((r) => r.id === id && r.status === 'verified')
}
function isStale(rs: RuleSet, todayDay: number): boolean {
  return todayDay - parseDay(rs.publishedAt.slice(0, 10)) > rs.constants.staleAfterDays
}

function finish(
  input: CheckInput, rs: RuleSet, d: number, todayDay: number,
  part: Pick<CheckResult, 'band' | 'window' | 'applyBy' | 'action' | 'fine' | 'compound' | 'total' | 'monthsRemaining'>,
  usedRules: string[], subjects: string[], reasons: Set<ReasonCode>, proof: ProofEntry[],
): CheckResult {
  for (const id of usedRules) if (!ruleVerified(rs, id)) reasons.add('RULE_UNVERIFIED')
  const conflicts = rs.conflicts
    .filter((c) => c.status === 'open' && c.affects.some((a) => usedRules.includes(a) || subjects.includes(a)))
    .map((c) => c.id)
  if (conflicts.length) reasons.add('CONFLICT_OPEN')
  if (isStale(rs, todayDay)) reasons.add('STALE_RULE')
  return {
    type: input.type, expiry: input.expiry, today: input.today, daysBeforeExpiry: d,
    status: reasons.size ? 'needs_verification' : 'ok', ...part,
    reasons: [...reasons], conflicts, proof, ruleSetVersion: rs.version,
  }
}

const NONE = { band: null, window: null, applyBy: null, fine: null, compound: null, total: null, monthsRemaining: null } as const

function studentPass(input: CheckInput, rs: RuleSet, d: number, todayDay: number, expiryDay: number): CheckResult {
  const c = rs.constants
  const reasons = new Set<ReasonCode>()
  const proof: ProofEntry[] = [{ key: 'days_before_expiry', params: { d } }]
  const applyByDay = expiryDay - c.applyByDays
  const applyBy = applyByDay < todayDay ? null : formatDay(applyByDay)
  proof.push({ key: 'apply_by', params: { expiry: input.expiry, days: c.applyByDays, applyBy } })
  const used = ['R01']

  if (d < 0) {
    const cannot = d < c.cannotRenewBelowDays
    used.push('R08')
    proof.push({ key: cannot ? 'cannot_renew' : 'expired', params: { d, limit: c.cannotRenewBelowDays } })
    return finish(input, rs, d, todayDay,
      { ...NONE, band: cannot ? 'cannot_renew' : 'expired', applyBy: null, action: 'contact_office' },
      used, [], reasons, proof)
  }

  const matches = rs.fineWindows.filter((w) => d >= w.minDays && (w.maxDays === null || d <= w.maxDays))
  used.push('R02')
  const subjects: string[] = matches.map((w) => w.id)
  const action = d <= c.applyByDays ? ('apply_now' as const) : ('wait' as const)

  if (matches.length === 0) {
    reasons.add('GAP')
    subjects.push('GAP')
    proof.push({ key: 'gap', params: { d } })
    return finish(input, rs, d, todayDay, { ...NONE, band: 'gap', applyBy, action }, used, subjects, reasons, proof)
  }
  if (matches.length > 1) {
    reasons.add('OVERLAP')
    subjects.push('OVERLAP')
  }
  for (const w of matches) {
    if (w.status !== 'verified') reasons.add('RULE_UNVERIFIED')
    if (!used.includes(w.ruleId)) used.push(w.ruleId)
    proof.push({ key: 'fine_window', params: { id: w.id, band: w.band, fineMyr: w.fineMyr } })
  }
  const withCompound = matches.some((w) => w.compoundMinMyr !== null)
  if (withCompound && !used.includes('R03')) used.push('R03')
  const totals = matches.map((w) => totalFor(w))
  const fine: Money = { minMyr: Math.min(...matches.map((w) => w.fineMyr)), maxMyr: Math.max(...matches.map((w) => w.fineMyr)) }
  const comp = matches.filter((w) => w.compoundMinMyr !== null)
  const compound: Money | null = comp.length
    ? { minMyr: Math.min(...comp.map((w) => w.compoundMinMyr as number)), maxMyr: Math.max(...comp.map((w) => w.compoundMaxMyr as number)) }
    : null
  const total: Money = { minMyr: Math.min(...totals.map((t) => t.minMyr)), maxMyr: Math.max(...totals.map((t) => t.maxMyr)) }
  if (compound) proof.push({ key: 'compound', params: { minMyr: compound.minMyr, maxMyr: compound.maxMyr } })
  const band = matches.length > 1 ? ('overlap' as const) : (matches[0] as FineWindow).band
  return finish(input, rs, d, todayDay, { ...NONE, band, applyBy, action, fine, compound, total }, used, subjects, reasons, proof)
}

function totalFor(w: FineWindow): Money {
  return {
    minMyr: w.fineMyr + (w.compoundMinMyr ?? 0),
    maxMyr: w.fineMyr + (w.compoundMaxMyr ?? 0),
  }
}

function passport(input: CheckInput, rs: RuleSet, d: number, todayDay: number): CheckResult {
  const months = wholeMonthsBetween(input.today, input.expiry)
  const warn = months < rs.constants.passportWarnMonths
  const window = d < 0 ? ('expired' as const) : warn ? ('warn' as const) : ('ok' as const)
  const action = window === 'expired' ? ('renew_now' as const) : window === 'warn' ? ('renew_soon' as const) : ('none' as const)
  const proof: ProofEntry[] = [
    { key: 'days_before_expiry', params: { d } },
    { key: 'passport_months', params: { months, warnBelow: rs.constants.passportWarnMonths } },
  ]
  return finish(input, rs, d, todayDay, { ...NONE, window, action, monthsRemaining: months }, ['R06'], [], new Set(), proof)
}

function renewalWindow(input: CheckInput, rs: RuleSet, d: number, todayDay: number): CheckResult {
  const { fromDays, toDays } = rs.constants.insuranceWindow
  const window = d < 0 ? ('expired' as const) : d < toDays ? ('urgent' as const) : d <= fromDays ? ('open' as const) : ('not_yet' as const)
  const action = window === 'not_yet' ? ('wait' as const) : window === 'open' ? ('renew_soon' as const) : ('renew_now' as const)
  const proof: ProofEntry[] = [
    { key: 'days_before_expiry', params: { d } },
    { key: 'renewal_window', params: { fromDays, toDays } },
  ]
  return finish(input, rs, d, todayDay, { ...NONE, window, action }, ['R07'], [], new Set(), proof)
}

function medical(input: CheckInput, rs: RuleSet, d: number, todayDay: number): CheckResult {
  const window = d < 0 ? ('expired' as const) : ('ok' as const)
  const proof: ProofEntry[] = [{ key: 'days_before_expiry', params: { d } }]
  return finish(input, rs, d, todayDay, { ...NONE, window, action: d < 0 ? 'renew_now' : 'none' }, ['R05'], [], new Set(), proof)
}

/** Pure. The same input and rule set always give the same result. */
export function checkObligation(input: CheckInput, rs: RuleSet): CheckResult {
  const todayDay = parseDay(input.today)
  const expiryDay = parseDay(input.expiry)
  const d = expiryDay - todayDay
  switch (input.type) {
    case 'student_pass': return studentPass(input, rs, d, todayDay, expiryDay)
    case 'passport': return passport(input, rs, d, todayDay)
    case 'insurance':
    case 'ikad': return renewalWindow(input, rs, d, todayDay)
    case 'medical_checkup': return medical(input, rs, d, todayDay)
  }
}
