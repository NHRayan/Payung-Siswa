// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { findDates, pickExpiry, suggestExpiries } from '../ocrDates'

describe('findDates', () => {
  it('reads day-first numeric dates', () => {
    expect(findDates('ISSUED 14/03/2025\nVALID UNTIL 14-03-2027').map((candidate) => candidate.date))
      .toEqual(['2025-03-14', '2027-03-14'])
  })

  it('reads month names in English and Malay', () => {
    expect(findDates('14 MAC 2027').map((candidate) => candidate.date)).toEqual(['2027-03-14'])
    expect(findDates('08 DEC 2026').map((candidate) => candidate.date)).toEqual(['2026-12-08'])
    expect(findDates('1 OGOS 2028').map((candidate) => candidate.date)).toEqual(['2028-08-01'])
  })

  it('fixes letters read as digits and drops impossible dates', () => {
    expect(findDates('14/O3/2O27').map((candidate) => candidate.date)).toEqual(['2027-03-14'])
    expect(findDates('31/02/2027')).toEqual([])
  })

  it('distinguishes issue and expiry dates printed on the same line', () => {
    const found = findDates('ISSUED 01/02/2024  VALID UNTIL 12/03/2027')
    expect(found.find((candidate) => candidate.date === '2024-02-01')?.excluded).toBe(true)
    expect(found.find((candidate) => candidate.date === '2027-03-12')?.nearExpiryWord).toBe(true)
  })
})

describe('pickExpiry', () => {
  it('prefers a date next to an expiry word', () => {
    expect(pickExpiry('TARIKH TAMAT\n14/03/2027\nDATE 20/12/2030', '2026-12-05')).toBe('2027-03-14')
  })

  it('does not mistake issue or birth dates for an expiry', () => {
    expect(pickExpiry('ISSUED 01/02/2024\nBORN 03/04/2004', '2026-12-05')).toBeNull()
  })

  it('preserves a clearly labelled expiry even when it is in the past', () => {
    expect(pickExpiry('VALID UNTIL 14/03/2025', '2026-12-05')).toBe('2025-03-14')
  })

  it('uses an unlabelled future date when no expiry label exists', () => {
    expect(pickExpiry('BORN 01/01/2004\n14/03/2025\n14/03/2027', '2026-12-05')).toBe('2027-03-14')
  })

  it('returns null when no useful date exists', () => {
    expect(pickExpiry('STUDENT PASS UTM', '2026-12-05')).toBeNull()
  })
})

describe('passport MRZ', () => {
  it('reads the expiry from the machine-readable lines', () => {
    const mrz = 'P<BGDRAYAN<<NAHID<HASAN<<<<<<<<<<<<<<<<<<<<<\nA12345678<0BGD0401017M3103152<<<<<<<<<<<<<<04'
    expect(pickExpiry(mrz, '2026-12-05')).toBe('2031-03-15')
  })

  it('keeps an expired passport MRZ date and marks it expired', () => {
    const mrz = 'A12345678<0BGD0401017M2412152<<<<<<<<<<<<<<04'
    expect(suggestExpiries(mrz, '2026-12-05')[0]).toEqual({
      date: '2024-12-15',
      reason: 'mrz',
      expired: true,
    })
  })

  it('marks a future MRZ date as not expired', () => {
    const mrz = 'A12345678<0BGD0401017M3103152<<<<<<<<<<<<<<04'
    expect(suggestExpiries(mrz, '2026-12-05')[0]).toEqual({
      date: '2031-03-15',
      reason: 'mrz',
      expired: false,
    })
  })

  it('copes with spaces OCR inserts', () => {
    expect(pickExpiry('A1234567 8<0BGD 0401017 M 3103152 <<<<<<<<', '2026-12-05')).toBe('2031-03-15')
  })
})

describe('suggestExpiries', () => {
  it('lists labelled dates first, including expired labelled dates, then other future dates', () => {
    const text = [
      'PRINTED 20/12/2030',
      'ISSUED 14/03/2025',
      'VALID UNTIL 14/03/2027',
      'VALID UNTIL 14/03/2025',
      '14-03-2027',
    ].join('\n')

    expect(suggestExpiries(text, '2026-12-05')).toEqual([
      { date: '2027-03-14', reason: 'label', expired: false },
      { date: '2025-03-14', reason: 'label', expired: true },
      { date: '2030-12-20', reason: 'future', expired: false },
    ])
  })
})