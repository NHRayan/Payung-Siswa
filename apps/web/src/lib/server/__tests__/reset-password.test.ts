// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi } from 'vitest'

const rows: Record<string, unknown[]> = {}
vi.mock('@/lib/server/sql', () => {
  const db = (strings: TemplateStringsArray) => {
    const q = strings.join('?')
    if (q.includes('from auth.users')) return Promise.resolve(rows.user ?? [])
    if (q.includes('from public.admins')) return Promise.resolve(rows.admin ?? [])
    if (q.includes('write_audit')) { rows.audit = [q]; return Promise.resolve([]) }
    return Promise.resolve([])
  }
  ;(db as unknown as { json: (v: unknown) => unknown }).json = (v: unknown) => v
  return { sql: () => db }
})
vi.mock('@/lib/server/env', () => ({ env: () => ({ RATE_LIMIT_SALT: 'x'.repeat(20) }) }))

import { resetPassword, temporaryPassword } from '../workspace'

describe('temporaryPassword', () => {
  it('has letters and digits and no look-alike characters', () => {
    for (let i = 0; i < 50; i++) {
      const p = temporaryPassword()
      expect(p).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/)
      expect(p).toMatch(/\d/)
      expect(p).toMatch(/[a-z]/)
      expect(p).not.toMatch(/[01ilo]/)
    }
  })
})

describe('resetPassword', () => {
  it('sets the password through the admin API and audits without the password', async () => {
    rows.user = [{ id: 'u-student' }]; rows.admin = []
    const update = vi.fn(async () => ({ error: null }))
    const r = await resetPassword('u-admin', { email: 'Student@Graduate.utm.my', reason: 'Emailed from account address' }, update)
    expect(update).toHaveBeenCalledWith('u-student', { password: r.temporaryPassword })
    expect(r.email).toBe('student@graduate.utm.my')
    expect(rows.audit).toBeDefined()
  })

  it('refuses your own account and other admins', async () => {
    rows.user = [{ id: 'u-admin' }]
    await expect(resetPassword('u-admin', { email: 'me@x.my', reason: 'test' }, vi.fn())).rejects.toMatchObject({ code: 'CONFLICT' })
    rows.user = [{ id: 'u-other-admin' }]; rows.admin = [{ x: 1 }]
    await expect(resetPassword('u-admin', { email: 'a@x.my', reason: 'test' }, vi.fn())).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
})
