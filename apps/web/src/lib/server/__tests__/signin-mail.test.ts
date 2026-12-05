// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi } from 'vitest'

vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }) }))
vi.mock('@/lib/server/env', () => ({ env: () => ({
  RATE_LIMIT_SALT: 'rate-salt-rate-salt', SUPABASE_URL: 'https://sup.example', SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service', SITE_URL: 'https://payung.example/', MAIL_FROM_NAME: 'Payung Siswa',
}) }))
vi.mock('@/lib/server/sql', () => ({ sql: () => null }))

import { sendOwnSignInEmail } from '../session'
import { renderSignInEmail } from '../templates/signInEmail'

const ok = { data: { properties: { email_otp: '482913', hashed_token: 'hash+/=', verification_type: 'magiclink' } }, error: null }

describe('sendOwnSignInEmail', () => {
  it('sends one email with the code and a link to the confirm route', async () => {
    const auth = { generateLink: vi.fn(async () => ok), createUser: vi.fn() }
    const send = vi.fn(async () => 'id')
    await sendOwnSignInEmail(' Student@Gmail.com ', auth as never, send)
    expect(auth.generateLink).toHaveBeenCalledWith({ type: 'magiclink', email: 'student@gmail.com' })
    expect(auth.createUser).not.toHaveBeenCalled()
    const mail = (send.mock.calls[0] as unknown as [{ to: string; subject: string; text: string; html: string }])[0]
    expect(mail.to).toBe('student@gmail.com')
    expect(mail.subject).toContain('482913')
    expect(mail.text).toContain('https://payung.example/api/v1/me/confirm?token_hash=hash%2B%2F%3D&type=magiclink')
  })

  it('creates the account for a new address, then sends', async () => {
    const auth = {
      generateLink: vi.fn().mockResolvedValueOnce({ data: null, error: { status: 404, code: 'user_not_found', message: 'User not found' } }).mockResolvedValueOnce(ok),
      createUser: vi.fn(async () => ({ error: null })),
    }
    const send = vi.fn(async () => 'id')
    await sendOwnSignInEmail('new@graduate.utm.my', auth as never, send)
    expect(auth.createUser).toHaveBeenCalledWith({ email: 'new@graduate.utm.my', email_confirm: true })
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('reports a delivery failure without leaking provider detail', async () => {
    const auth = { generateLink: vi.fn(async () => ok), createUser: vi.fn() }
    const send = vi.fn(async () => { throw new Error('550 domain not verified') })
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(sendOwnSignInEmail('a@b.co', auth as never, send)).rejects.toMatchObject({ code: 'INTERNAL', message: 'Could not send the sign-in email. Try again shortly.' })
    err.mockRestore()
  })
})

describe('renderSignInEmail', () => {
  it('puts the code in the subject and both parts in the body', () => {
    const m = renderSignInEmail({ code: '123456', link: 'https://x.test/l', minutes: 60 })
    expect(m.subject).toBe('123456 is your Payung Siswa code')
    expect(m.html).toContain('https://x.test/l')
    expect(m.text).toContain('123456')
  })
})
