// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { checkObligation, addDays, klDateFromEpochMs, parseDay, formatDay } from '../src'
import { SEED, TODAY } from './fixtures'

const run = (d: number) => checkObligation({ type: 'student_pass', today: TODAY, expiry: addDays(TODAY, d) }, SEED)
const KNOWN_GAP = (d: number) => d >= 29 && d <= 34
const KNOWN_OVERLAP = (d: number) => d === 14

describe('properties swept over every day from -200 to 400', () => {
  const days = Array.from({ length: 601 }, (_, i) => i - 200)

  it('is deterministic', () => {
    for (const d of days) expect(run(d)).toEqual(run(d))
  })
  it('exactly one window matches outside the known gap and overlap', () => {
    for (const d of days.filter((x) => x >= 0)) {
      const n = SEED.fineWindows.filter((w) => d >= w.minDays && (w.maxDays === null || d <= w.maxDays)).length
      if (KNOWN_GAP(d)) expect(n).toBe(0)
      else if (KNOWN_OVERLAP(d)) expect(n).toBe(2)
      else expect(n).toBe(1)
    }
  })
  it('the fine never decreases as the days remaining fall', () => {
    let last = -1
    for (const d of days.filter((x) => x >= 0).sort((a, b) => b - a)) {
      const r = run(d)
      if (r.band === 'gap' || r.band === 'overlap') continue
      expect((r.fine as { maxMyr: number }).maxMyr).toBeGreaterThanOrEqual(last)
      last = (r.fine as { maxMyr: number }).maxMyr
    }
  })
  it('day math round trips', () => {
    for (let n = -40000; n <= 60000; n += 37) expect(parseDay(formatDay(n))).toBe(n)
  })
})

describe('Kuala Lumpur midnight edges', () => {
  it('15:59:59 UTC is still the same KL day', () => {
    expect(klDateFromEpochMs(Date.UTC(2026, 11, 1, 15, 59, 59))).toBe('2026-12-01')
  })
  it('16:00:00 UTC is the next KL day', () => {
    expect(klDateFromEpochMs(Date.UTC(2026, 11, 1, 16, 0, 0))).toBe('2026-12-02')
  })
  it('crosses a year end', () => {
    expect(klDateFromEpochMs(Date.UTC(2026, 11, 31, 16, 0, 0))).toBe('2027-01-01')
  })
})
