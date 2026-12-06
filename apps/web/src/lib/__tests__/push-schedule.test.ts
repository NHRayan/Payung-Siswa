// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi, afterEach } from 'vitest'
import { renewalDates } from '@payung/engine'
import { buildSchedule } from '../push'
import type { Store } from '../repo'

const base: Store = {
  version: 2, obligations: [], consent: { analytics: false, assistantContext: false, privacyVersion: '' }, kitProgress: {},
  firstResultAt: null, offlineSeen: false, profile: null, renewalDone: [], readyDone: [], remindersOff: [], customReminders: [], snoozedOn: null, catOn: true,
}
const ob = (type: 'student_pass' | 'passport', expiry: string) => ({ id: type, type, expiry, label: null, createdAt: '', updatedAt: '', checkedAt: null })

afterEach(() => vi.useRealTimers())

describe('buildSchedule', () => {
  it('builds renewal reminders at 9 am KL from the engine and respects switched-off ones', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-01T00:00:00Z'))
    const store = { ...base, obligations: [ob('student_pass', '2027-03-14')], remindersOff: ['reminder'] }
    const items = buildSchedule(store, '2026-12-01')
    const d = renewalDates('2027-03-14')
    expect(items.map((i) => i.key)).toEqual(['renewal-start-2027-03-14', 'renewal-target-2027-03-14', 'renewal-lastDay-2027-03-14'])
    expect(items[0]!.at).toBe(`${d.start}T09:00:00+08:00`)
  })

  it('adds document expiries and custom reminders, and drops the past', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-01T00:00:00Z'))
    const store = { ...base, obligations: [ob('passport', '2027-02-01')], customReminders: [
      { id: 'a', date: '2026-12-20', time: '18:30', note: 'Collect photos' },
      { id: 'b', date: '2026-11-01', time: '09:00', note: 'Old' },
    ] }
    const items = buildSchedule(store, '2026-12-01')
    expect(items.map((i) => i.key)).toEqual(['custom-a', 'expiry-passport-2027-02-01'])
    expect(items[0]).toMatchObject({ at: '2026-12-20T18:30:00+08:00', body: 'Collect photos' })
  })
})
