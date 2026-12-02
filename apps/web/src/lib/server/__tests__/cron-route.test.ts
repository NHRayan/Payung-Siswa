// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/server/env', () => ({ env: () => ({ CRON_SECRET: 'a'.repeat(32) }) }))
vi.mock('@/lib/server/sql', () => ({ sql: () => stubDb }))
vi.mock('@/lib/server/jobs', async (orig) => {
  const real = await orig<typeof import('../jobs')>()
  return {
    ...real,
    runAllSteps: vi.fn(async () => [
      { step: 'keep_alive', ok: true, skipped: false, ms: 1, detail: {} },
      { step: 'link_health', ok: true, skipped: true, ms: 0, detail: {} },
    ]),
    CORE_STEPS: real.CORE_STEPS,
  }
})
vi.mock('@/lib/server/link-health', () => ({ checkKitLinks: vi.fn(async () => []) }))
vi.mock('@/lib/server/log', () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }))

const stubDb = {
  async template() { return [] },
  json: (v: unknown) => v,
}

import { GET, POST, maxDuration } from '../../../app/api/cron/tick/route'

const AUTH = { authorization: `Bearer ${'a'.repeat(32)}` }

describe('cron tick auth', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('rejects a missing token', async () => {
    const res = await POST(new Request('https://x/api/cron/tick', { method: 'POST' }))
    expect(res.status).toBe(401)
  })
  it('rejects a wrong token', async () => {
    const res = await POST(new Request('https://x/api/cron/tick', { method: 'POST', headers: { authorization: `Bearer ${'b'.repeat(32)}` } }))
    expect(res.status).toBe(401)
  })
  it('rejects a token of different length without leaking the compare', async () => {
    const res = await POST(new Request('https://x/api/cron/tick', { method: 'POST', headers: { authorization: 'Bearer short' } }))
    expect(res.status).toBe(401)
  })
  it('accepts the correct token on POST and returns step outcomes', async () => {
    const res = await POST(new Request('https://x/api/cron/tick', { method: 'POST', headers: AUTH }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.ok).toBe(true)
    expect(body.steps.map((s: { step: string }) => s.step)).toEqual(['keep_alive', 'link_health'])
  })
  it('accepts the correct token on GET', async () => {
    const res = await GET(new Request('https://x/api/cron/tick', { headers: AUTH }))
    expect(res.status).toBe(200)
  })
  it('accepts a Vercel cron request that carries the secret in its own header', async () => {
    const res = await GET(new Request('https://x/api/cron/tick', { headers: { 'x-vercel-cron': '1', 'x-vercel-cron-auth': 'a'.repeat(32) } }))
    expect(res.status).toBe(200)
  })
  it('rejects a Vercel cron header without the matching secret', async () => {
    const res = await GET(new Request('https://x/api/cron/tick', { headers: { 'x-vercel-cron': '1', 'x-vercel-cron-auth': 'wrong' } }))
    expect(res.status).toBe(401)
  })
  it('declares maxDuration for the platform', () => {
    expect(maxDuration).toBe(60)
  })
})
