// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { findDates, pickExpiry, suggestExpiries } from '../ocrDates'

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
  it('never suggests a past date, so nothing is filled in by default', () => {
    expect(pickExpiry('ISSUED 01/02/2024\nBORN 03/04/2004', '2026-12-05')).toBeNull()
    expect(pickExpiry('VALID UNTIL 14/03/2025', '2026-12-05')).toBeNull()
  })
  it('returns null when nothing looks like a date', () => {
    expect(pickExpiry('STUDENT PASS UTM', '2026-12-05')).toBeNull()
  })
})

describe('passport MRZ', () => {
  it('reads the expiry from the machine-readable lines', () => {
    const mrz = 'P<BGDRAYAN<<NAHID<HASAN<<<<<<<<<<<<<<<<<<<<<\nA12345678<0BGD0401017M3103152<<<<<<<<<<<<<<04'
    expect(pickExpiry(mrz, '2026-12-05')).toBe('2031-03-15')
  })
  it('marks it as read from the machine-readable lines', () => {
    expect(suggestExpiries('A12345678<0BGD0401017M3103152<<<<<<<<<<<<<<04', '2026-12-05')[0]).toEqual({ date: '2031-03-15', reason: 'mrz' })
  })
  it('copes with spaces OCR inserts', () => {
    expect(pickExpiry('A1234567 8<0BGD 0401017 M 3103152 <<<<<<<<', '2026-12-05')).toBe('2031-03-15')
  })
})

describe('suggestExpiries', () => {
  it('lists labelled dates first, then other future dates, without duplicates or past dates', () => {
    const text = 'PRINTED 20/12/2030\nISSUED 14/03/2025\nVALID UNTIL 14/03/2027\n14-03-2027'
    expect(suggestExpiries(text, '2026-12-05')).toEqual([{ date: '2027-03-14', reason: 'label' }, { date: '2030-12-20', reason: 'future' }])
  })
})
