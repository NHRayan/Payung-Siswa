// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { findDates, pickExpiry } from '../ocrDates'

describe('findDates', () => {
  it('reads day-first numeric dates', () => {
    expect(findDates('ISSUED 14/03/2025\nVALID UNTIL 14-03-2027').map((c) => c.date)).toEqual(['2025-03-14', '2027-03-14'])
  })
  it('reads month names in English and Malay', () => {
    expect(findDates('14 MAC 2027').map((c) => c.date)).toEqual(['2027-03-14'])
    expect(findDates('08 DEC 2026').map((c) => c.date)).toEqual(['2026-12-08'])
    expect(findDates('1 OGOS 2028').map((c) => c.date)).toEqual(['2028-08-01'])
  })
  it('fixes letters read as digits and drops impossible dates', () => {
    expect(findDates('14/O3/2O27').map((c) => c.date)).toEqual(['2027-03-14'])
    expect(findDates('31/02/2027')).toEqual([])
  })
})

describe('pickExpiry', () => {
  it('prefers a date next to an expiry word', () => {
    expect(pickExpiry('TARIKH TAMAT\n14/03/2027\nDATE 20/12/2030', '2026-12-05')).toBe('2027-03-14')
  })
  it('otherwise takes the latest date that is not in the past', () => {
    expect(pickExpiry('BORN 01/01/2004\n14/03/2025\n14/03/2027', '2026-12-05')).toBe('2027-03-14')
  })
  it('returns null when nothing looks like a date', () => {
    expect(pickExpiry('STUDENT PASS UTM', '2026-12-05')).toBeNull()
  })
})
