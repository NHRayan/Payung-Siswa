// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { addMonths, renewalDates, renewalCountdown, renewalWarnings } from '../src'

describe('addMonths', () => {
  it.each([
    ['2027-03-14', -3, '2026-12-14'],
    ['2027-03-14', -2, '2027-01-14'],
    ['2026-05-31', -3, '2026-02-28'],
    ['2028-05-31', -3, '2028-02-29'],
    ['2027-03-31', -1, '2027-02-28'],
    ['2026-12-31', 2, '2027-02-28'],
    ['2027-01-15', -1, '2026-12-15'],
  ])('%s %+d months = %s', (from, n, want) => {
    expect(addMonths(from, n)).toBe(want)
  })

  it('rejects an impossible date', () => {
    expect(() => addMonths('2027-02-30', -1)).toThrow(RangeError)
  })
})

describe('renewalDates', () => {
  it('matches the worked sample from the plan', () => {
    expect(renewalDates('2027-03-14')).toEqual({
      expiry: '2027-03-14',
      start: '2026-12-14',
      reminder: '2026-12-07',
      target: '2027-01-14',
      lastDay: '2027-01-28',
    })
  })

  it('handles a month-end expiry in a leap year', () => {
    const d = renewalDates('2028-05-31')
    expect(d.start).toBe('2028-02-29')
    expect(d.reminder).toBe('2028-02-22')
    expect(d.target).toBe('2028-03-31')
    expect(d.lastDay).toBe('2028-04-16')
  })

  it('keeps the order reminder < start < target < last day < expiry for every day of a year', () => {
    for (let i = 0; i < 366; i++) {
      const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10)
      const d = renewalDates(day)
      expect(d.reminder < d.start && d.start < d.target && d.target < d.lastDay && d.lastDay < d.expiry).toBe(true)
    }
  })
})

describe('renewalCountdown', () => {
  const d = renewalDates('2027-03-14')
  it.each([
    ['2026-12-05', 'before_start', 9],
    ['2026-12-14', 'started', 31],
    ['2027-01-14', 'started', 0],
    ['2027-01-15', 'past_target', 13],
    ['2027-01-28', 'past_target', 0],
    ['2027-02-01', 'past_last_day', 41],
    ['2027-03-15', 'expired', 1],
  ] as const)('on %s the phase is %s with %i days', (today, phase, days) => {
    const c = renewalCountdown(d, today)
    expect(c.phase).toBe(phase)
    expect(c.days).toBe(days)
  })
})

describe('renewalWarnings', () => {
  const dates = renewalDates('2027-03-14')
  it('warns when insurance ends before the target date', () => {
    expect(renewalWarnings({ dates, insuranceExpiry: '2026-12-08' })).toEqual([{ kind: 'insurance_ends_before_target', insuranceExpiry: '2026-12-08' }])
  })
  it('warns at 18 months of passport validity or less and at 7 blank pages or fewer', () => {
    const w = renewalWarnings({ dates, passportExpiry: '2028-07-14', passportBlankPages: 7 })
    expect(w.map((x) => x.kind)).toEqual(['passport_validity_short', 'passport_pages_low'])
  })
  it('is quiet for a healthy passport', () => {
    expect(renewalWarnings({ dates, passportExpiry: '2029-08-01', passportBlankPages: 12, insuranceExpiry: '2027-09-01' })).toEqual([])
  })
})
