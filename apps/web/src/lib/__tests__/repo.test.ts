// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, beforeEach } from 'vitest'
import { readStore, addObligation, setConsent, setKitProgress, clearStore, updateStore } from '../repo'

describe('local repository (localStorage, zod-validated, versioned)', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearStore()
  })

  it('starts empty', () => {
    const s = readStore()
    expect(s.obligations).toEqual([])
    expect(s.version).toBe(2)
  })

  it('adds an obligation and caps at 20', () => {
    for (let i = 0; i < 25; i++) addObligation({ type: 'student_pass', expiry: '2027-03-15' })
    expect(readStore().obligations.length).toBe(20)
  })

  it('rejects invalid obligation types via the zod schema', () => {
    window.localStorage.setItem('payung-store', JSON.stringify({ version: 2, obligations: [{ id: 'x', type: 'nonsense', expiry: '2027-03-15', label: null, createdAt: '', updatedAt: '', checkedAt: null }] }))
    expect(readStore().obligations).toEqual([])
  })

  it('migrates v1 shape (type+expiry without ids)', () => {
    window.localStorage.setItem('payung-store', JSON.stringify({ version: 1, obligations: [{ type: 'passport', expiry: '2028-01-01' }] }))
    const s = readStore()
    expect(s.version).toBe(2)
    expect(s.obligations[0].type).toBe('passport')
    expect(s.obligations[0].expiry).toBe('2028-01-01')
  })

  it('stores consent and kit progress', () => {
    setConsent({ analytics: true, privacyVersion: '2026-12-01' })
    setKitProgress('guide-student-pass-renewal', ['check-date'])
    const s = readStore()
    expect(s.consent.analytics).toBe(true)
    expect(s.consent.privacyVersion).toBe('2026-12-01')
    expect(s.kitProgress['guide-student-pass-renewal']).toEqual(['check-date'])
  })

  it('survives quota errors without throwing', () => {
    const failing = {
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
      getItem: () => null,
      removeItem: () => {},
    } as unknown as Storage
    Object.defineProperty(window, 'localStorage', { value: failing, configurable: true, writable: true })
    const res = updateStore((s) => s)
    expect(res.ok).toBe(false)
  })
})
