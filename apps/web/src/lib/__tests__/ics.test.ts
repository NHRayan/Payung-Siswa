// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { buildIcs } from '../ics'
import { checkObligation } from '@payung/engine'
import { SEED_RULESET } from '@payung/contract/seed'

describe('client-side .ics generation', () => {
  it('builds an all-day VEVENT with 7-day and 1-day alarms and a stable UID', () => {
    const result = checkObligation({ type: 'student_pass', expiry: '2027-03-15', today: '2026-12-02' }, SEED_RULESET)
    expect(result.applyBy).toBe('2027-01-24')
    const ics = buildIcs({ type: 'student_pass', expiry: '2027-03-15', applyBy: result.applyBy as string, locale: 'en' })
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('DTSTART;VALUE=DATE:20270124')
    expect(ics).toContain('TRIGGER:-P7D')
    expect(ics).toContain('TRIGGER:-P1D')
    expect(ics.match(/UID:payung-[a-z0-9]+@payung\.student/)).toBeTruthy()
    // Stable: same input, same UID.
    const again = buildIcs({ type: 'student_pass', expiry: '2027-03-15', applyBy: '2027-01-24', locale: 'en' })
    expect(again).toBe(ics)
  })
})

describe('engine is the only source of dates (render contract)', () => {
  it('produces the 50-day apply-by and the correct band for 40 days out', () => {
    const result = checkObligation({ type: 'student_pass', expiry: '2027-01-11', today: '2026-12-02' }, SEED_RULESET)
    expect(result.daysBeforeExpiry).toBe(40)
    expect(result.band).toBe('w5_7')
    expect(result.fine?.minMyr).toBe(50)
  })

  it('marks the 29–34 day gap as needs_verification with GAP reason', () => {
    const result = checkObligation({ type: 'student_pass', expiry: '2027-01-01', today: '2026-12-02' }, SEED_RULESET)
    expect(result.daysBeforeExpiry).toBe(30)
    expect(result.band).toBe('gap')
    expect(result.reasons).toContain('GAP')
    expect(result.status).toBe('needs_verification')
  })
})
