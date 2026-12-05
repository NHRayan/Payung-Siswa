// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { alertLevel, pickPrimary, readiness } from '../dashboard'

const today = '2026-12-05'

describe('dashboard helpers', () => {
  it('counts valid, expiring, expired and missing documents', () => {
    const r = readiness([
      { type: 'student_pass', expiry: '2027-06-01' },
      { type: 'passport', expiry: '2026-12-20' },
      { type: 'insurance', expiry: '2026-11-01' },
    ], today)
    expect(r).toEqual({ valid: 1, expiring: 1, expired: 1, missing: 2 })
  })
  it('prefers the earliest student pass over other documents', () => {
    const p = pickPrimary([{ type: 'passport', expiry: '2026-12-10' }, { type: 'student_pass', expiry: '2027-03-01' }, { type: 'student_pass', expiry: '2027-02-01' }])
    expect(p?.expiry).toBe('2027-02-01')
    expect(pickPrimary([])).toBeNull()
  })
  it('raises an alert only when something is late or close', () => {
    expect(alertLevel(90, 60)).toBe('none')
    expect(alertLevel(90, 10)).toBe('soon')
    expect(alertLevel(-3, null)).toBe('late')
    expect(alertLevel(90, -1)).toBe('late')
    expect(alertLevel(null, null)).toBe('none')
  })
})
