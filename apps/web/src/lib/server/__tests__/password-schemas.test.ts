// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { SignUpSchema, PasswordSchema } from '../passwordSchemas'

describe('password accounts', () => {
  it('needs 8+ characters with letters and numbers', () => {
    expect(PasswordSchema.safeParse('short1').success).toBe(false)
    expect(PasswordSchema.safeParse('lettersonly').success).toBe(false)
    expect(PasswordSchema.safeParse('12345678').success).toBe(false)
    expect(PasswordSchema.safeParse('payung2026').success).toBe(true)
  })
  it('requires name, any email, matric and accepted terms', () => {
    const ok = { name: 'Nahid', email: 'me@gmail.com', matric: 'A24MJ5012', password: 'payung2026', acceptTerms: true }
    expect(SignUpSchema.safeParse(ok).success).toBe(true)
    expect(SignUpSchema.safeParse({ ...ok, acceptTerms: false }).success).toBe(false)
    expect(SignUpSchema.safeParse({ ...ok, matric: 'A2' }).success).toBe(false)
    expect(SignUpSchema.safeParse({ ...ok, role: 'admin' }).success).toBe(false)
  })
})
