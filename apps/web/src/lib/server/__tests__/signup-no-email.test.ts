// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi } from 'vitest'

vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }) }))
vi.mock('@/lib/server/env', () => ({ env: () => ({
  RATE_LIMIT_SALT: 'rate-salt-rate-salt', SUPABASE_URL: 'https://sup.example', SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service', SITE_URL: 'https://payung.example/', MAIL_FROM_NAME: 'Payung Siswa',
}) }))
// Every rate-limit check passes.
vi.mock('@/lib/server/sql', () => ({ sql: () => async () => [{ ok: true }] }))

import { signUpWithPassword } from '../session'

const input = { name: ' Aisha Rahman ', email: ' New@Graduate.utm.my ', matric: 'a24mj0001', password: 'monsoon2026' }

describe('signUpWithPassword (no email)', () => {
  it('creates a confirmed account through the admin API with the profile in metadata', async () => {
    const auth = { generateLink: vi.fn(), createUser: vi.fn(async () => ({ error: { status: 422, code: 'email_exists' } })) }
    await expect(signUpWithPassword(input, auth as never)).rejects.toMatchObject({ code: 'CONFLICT' })
    const arg = (auth.createUser.mock.calls[0] as unknown as [Record<string, unknown>])[0]
    expect(arg).toMatchObject({ email: 'new@graduate.utm.my', password: 'monsoon2026', email_confirm: true })
    expect(arg.user_metadata).toMatchObject({ display_name: 'Aisha Rahman', matric_no: 'A24MJ0001' })
    expect(auth.generateLink).not.toHaveBeenCalled()
  })

  it('maps a weak password to a validation error', async () => {
    const auth = { generateLink: vi.fn(), createUser: vi.fn(async () => ({ error: { status: 422, code: 'weak_password' } })) }
    await expect(signUpWithPassword(input, auth as never)).rejects.toMatchObject({ code: 'VALIDATION' })
  })

  it('hides provider detail on unexpected failures', async () => {
    const auth = { generateLink: vi.fn(), createUser: vi.fn(async () => ({ error: { status: 500, code: 'unexpected_failure', message: 'db down' } })) }
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(signUpWithPassword(input, auth as never)).rejects.toMatchObject({ code: 'INTERNAL' })
    spy.mockRestore()
  })
})
