// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { scrubText, normalizeQuery } from '../scrub'
import { fingerprint } from '../errors'
import { klWeekStartMs } from '../time'
import { originAllowed } from '../http'
import { totpAgeSeconds } from '../auth'

describe('scrub', () => {
  it('removes emails, phones and passport-like strings', () => {
    const out = scrubText('mail me a.b@uni.edu.my or +60 12-345 6789, passport A12345678')
    expect(out).not.toMatch(/@|12345678|345 6789/)
  })
  it('keeps normal text', () => expect(scrubText('The fine on 2026-12-01 looks wrong')).toBe('The fine on 2026-12-01 looks wrong'))
  it('normalizes safe queries and drops unsafe ones', () => {
    expect(normalizeQuery('  Student   PASS ')).toBe('student pass')
    expect(normalizeQuery('a1234567')).toBeNull()
    expect(normalizeQuery('x@y.com')).toBeNull()
    expect(normalizeQuery('a'.repeat(61))).toBeNull()
  })
})
describe('fingerprint', () => {
  it('ignores numbers in the message and line numbers in the frame', () => {
    const a = fingerprint('server', '/x', 'failed on row 12', 'Error\n    at f (a.ts:10:5)')
    const b = fingerprint('server', '/x', 'failed on row 98', 'Error\n    at f (a.ts:44:9)')
    expect(a).toBe(b)
    expect(a).not.toBe(fingerprint('server', '/y', 'failed on row 12', 'Error\n    at f (a.ts:10:5)'))
  })
})
describe('week start', () => {
  it('is Monday 03:00 KL', () => {
    const wed = Date.UTC(2026, 11, 2, 4, 0, 0) // Wed 2 Dec 12:00 KL
    expect(new Date(klWeekStartMs(wed)).toISOString()).toBe('2026-11-29T19:00:00.000Z') // Mon 30 Nov 03:00 KL
  })
  it('uses the previous Monday before 03:00 on Monday', () => {
    const early = Date.UTC(2026, 10, 29, 20, 0, 0) // Mon 30 Nov 04:00 KL is after; use 02:00 KL
    const before = Date.UTC(2026, 10, 29, 18, 0, 0) // Mon 30 Nov 02:00 KL
    expect(new Date(klWeekStartMs(before)).toISOString()).toBe('2026-11-22T19:00:00.000Z')
    expect(new Date(klWeekStartMs(early)).toISOString()).toBe('2026-11-29T19:00:00.000Z')
  })
})
describe('origin check', () => {
  const allowed = new Set(['https://payung.example'])
  it('accepts listed origins', () => expect(originAllowed('https://payung.example', false, allowed)).toBe(true))
  it('rejects others', () => expect(originAllowed('https://evil.example', true, allowed)).toBe(false))
  it('accepts the same origin the request was sent to, and only that', () => {
    expect(originAllowed('https://payung-siswa-nhr-ayan.vercel.app', false, allowed, 'https://payung-siswa-nhr-ayan.vercel.app')).toBe(true)
    expect(originAllowed('https://evil.example', false, allowed, 'https://payung-siswa-nhr-ayan.vercel.app')).toBe(false)
  })
  it('needs a bearer token when there is no origin', () => {
    expect(originAllowed(null, false, allowed)).toBe(false)
    expect(originAllowed(null, true, allowed)).toBe(true)
  })
})
describe('totp age', () => {
  it('uses the newest totp entry', () => {
    expect(totpAgeSeconds([{ method: 'password', timestamp: 100 }, { method: 'totp', timestamp: 900 }], 1000)).toBe(100)
    expect(totpAgeSeconds([{ method: 'password', timestamp: 100 }], 1000)).toBeNull()
  })
})
