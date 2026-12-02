// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { checkObligation, addDays, passportHandIn } from '../src'
import { SEED, VERIFIED, TODAY } from './fixtures'

const sp = (d: number, rs = SEED, today = TODAY) =>
  checkObligation({ type: 'student_pass', today, expiry: addDays(today, d) }, rs)

describe('student pass fine bands, expected values fixed by hand', () => {
  it.each([
    [120, 'none'], [90, 'none'], [51, 'none'], [50, 'none'],
    [49, 'w5_7'], [36, 'w5_7'], [35, 'w5_7'],
    [34, 'gap'], [33, 'gap'], [29, 'gap'],
    [28, 'w2_4'], [15, 'w2_4'],
    [14, 'overlap'],
    [13, 'w0_2'], [1, 'w0_2'], [0, 'w0_2'],
    [-1, 'expired'], [-90, 'expired'],
    [-91, 'cannot_renew'],
  ] as const)('d = %i gives band %s', (d, band) => {
    const r = sp(d)
    expect(r.band).toBe(band)
    expect(r.daysBeforeExpiry).toBe(d)
  })

  it.each([
    [50, 0, 0], [49, 50, 50], [35, 50, 50], [28, 100, 100], [15, 100, 100], [13, 150, 150], [0, 150, 150],
  ])('d = %i fine is RM%i to RM%i', (d, min, max) => {
    const r = sp(d)
    expect(r.fine).toEqual({ minMyr: min, maxMyr: max })
  })

  it('latest band adds the compound range, total RM1,170 to RM1,250', () => {
    const r = sp(5)
    expect(r.compound).toEqual({ minMyr: 1020, maxMyr: 1100 })
    expect(r.total).toEqual({ minMyr: 1170, maxMyr: 1250 })
    expect(r.conflicts).toContain('C1')
  })

  it('overlap at 14 returns the union and flags it', () => {
    const r = sp(14)
    expect(r.fine).toEqual({ minMyr: 100, maxMyr: 150 })
    expect(r.reasons).toContain('OVERLAP')
    expect(r.status).toBe('needs_verification')
  })

  it('gap has no fine and says so', () => {
    const r = sp(31)
    expect(r.fine).toBeNull()
    expect(r.reasons).toContain('GAP')
    expect(r.conflicts).toContain('C3')
  })
})

describe('apply-by date', () => {
  it('is expiry minus 50 days', () => {
    expect(sp(120).applyBy).toBe(addDays(TODAY, 70))
    expect(sp(120).action).toBe('wait')
  })
  it('is today when exactly 50 days remain', () => {
    expect(sp(50).applyBy).toBe(TODAY)
    expect(sp(50).action).toBe('apply_now')
  })
  it('is null and apply_now once past', () => {
    expect(sp(49).applyBy).toBeNull()
    expect(sp(49).action).toBe('apply_now')
  })
  it('expired and cannot_renew send the user to the office', () => {
    expect(sp(-1).action).toBe('contact_office')
    expect(sp(-91).action).toBe('contact_office')
  })
})

describe('calendar edges', () => {
  it('handles a leap day', () => {
    const r = checkObligation({ type: 'student_pass', today: '2028-02-28', expiry: '2028-03-01' }, SEED)
    expect(r.daysBeforeExpiry).toBe(2)
  })
  it('handles a non leap February', () => {
    const r = checkObligation({ type: 'student_pass', today: '2027-02-28', expiry: '2027-03-01' }, SEED)
    expect(r.daysBeforeExpiry).toBe(1)
  })
  it('handles month end and year end', () => {
    const r = checkObligation({ type: 'student_pass', today: '2026-12-31', expiry: '2027-01-31' }, SEED)
    expect(r.daysBeforeExpiry).toBe(31)
    expect(r.band).toBe('gap')
  })
  it('rejects impossible dates', () => {
    expect(() => checkObligation({ type: 'student_pass', today: '2027-02-29', expiry: '2027-03-01' }, SEED)).toThrow(RangeError)
  })
})

describe('verification state', () => {
  it('seed rules never return ok', () => {
    for (const d of [100, 40, 20, 5, -10]) expect(sp(d).status).toBe('needs_verification')
  })
  it('a verified rule set returns ok outside gap, overlap and the compound band', () => {
    expect(sp(100, VERIFIED).status).toBe('ok')
    expect(sp(40, VERIFIED).status).toBe('ok')
    expect(sp(20, VERIFIED).status).toBe('ok')
    expect(sp(5, VERIFIED).status).toBe('ok')
    expect(sp(-10, VERIFIED).status).toBe('ok')
  })
  it('a verified rule set still flags gap and overlap', () => {
    expect(sp(31, VERIFIED).reasons).toContain('GAP')
    expect(sp(14, VERIFIED).reasons).toContain('OVERLAP')
  })
  it('an open conflict blocks ok', () => {
    const rs = { ...VERIFIED, conflicts: VERIFIED.conflicts.map((c) => (c.id === 'C1' ? { ...c, status: 'open' as const } : c)) }
    expect(sp(5, rs).status).toBe('needs_verification')
    expect(sp(5, rs).reasons).toContain('CONFLICT_OPEN')
    expect(sp(40, rs).status).toBe('ok')
  })
  it('a rule set older than 30 days is stale', () => {
    const r = sp(100, VERIFIED, '2027-01-05')
    expect(r.reasons).toContain('STALE_RULE')
    expect(r.status).toBe('needs_verification')
  })
  it('exactly 30 days old is not yet stale', () => {
    expect(sp(100, VERIFIED, '2026-12-31').reasons).not.toContain('STALE_RULE')
  })
  it('proof carries keys and params', () => {
    const r = sp(40)
    expect(r.proof.map((p) => p.key)).toEqual(['days_before_expiry', 'apply_by', 'fine_window'])
  })
})

describe('passport warning below 18 months', () => {
  const p = (expiry: string, today = TODAY) => checkObligation({ type: 'passport', today, expiry }, VERIFIED)
  it('17 months warns', () => {
    const r = p('2028-05-01')
    expect(r.monthsRemaining).toBe(17)
    expect(r.window).toBe('warn')
    expect(r.action).toBe('renew_soon')
  })
  it('18 months is fine', () => {
    const r = p('2028-06-01')
    expect(r.monthsRemaining).toBe(18)
    expect(r.window).toBe('ok')
  })
  it('18 months minus one day counts as 17', () => {
    expect(p('2028-06-01', '2026-12-02').monthsRemaining).toBe(17)
  })
  it('an expired passport asks for renewal now', () => {
    expect(p('2026-11-30').window).toBe('expired')
    expect(p('2026-11-30').action).toBe('renew_now')
  })
})

describe('insurance and i-Kad window, 90 to 21 days', () => {
  const w = (type: 'insurance' | 'ikad', d: number) => checkObligation({ type, today: TODAY, expiry: addDays(TODAY, d) }, VERIFIED)
  it.each([
    [91, 'not_yet'], [90, 'open'], [45, 'open'], [21, 'open'], [20, 'urgent'], [0, 'urgent'], [-1, 'expired'],
  ] as const)('insurance d = %i is %s', (d, state) => expect(w('insurance', d).window).toBe(state))
  it('i-Kad follows the same window', () => {
    expect(w('ikad', 60).window).toBe('open')
    expect(w('ikad', 10).action).toBe('renew_now')
  })
})

describe('passport hand-in, conflict C2', () => {
  it.each([
    [49, false, false], [50, true, false], [89, true, false], [90, true, true],
  ])('emgs %i%% reached50=%s reached90=%s', (pct, a, b) => {
    const r = passportHandIn(pct, SEED)
    expect(r.candidates).toEqual([
      { thresholdPercent: 50, reached: a },
      { thresholdPercent: 90, reached: b },
    ])
    expect(r.resolved).toBe(false)
    expect(r.status).toBe('needs_verification')
  })
  it('rejects out of range input', () => {
    expect(() => passportHandIn(101, SEED)).toThrow(RangeError)
  })
})
