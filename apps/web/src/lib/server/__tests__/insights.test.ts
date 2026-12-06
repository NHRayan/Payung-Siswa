// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi, beforeEach } from 'vitest'

let pushOn = false
vi.mock('@/lib/server/env', () => ({ env: () => ({ ASSISTANT_DAILY_CAP: '45', OPENROUTER_API_KEY: 'sk-test-0123456789', AI_PROVIDER: 'openrouter', RELEASE_SHA: 'abcdef123' }) }))
vi.mock('@/lib/server/mailer', () => ({ mailChannel: () => 'none' }))
vi.mock('@/lib/server/push', () => ({ pushKeys: () => (pushOn ? { publicKey: 'p', privateKey: 'k', subject: 's' } : null) }))

import { getInsights } from '../insights'

const NOW = Date.parse('2026-12-06T12:00:00Z')

function fakeDb(k: Record<string, number | null>, cronAt: string | null, cronOk = true) {
  const db = ((strings: TemplateStringsArray) => {
    const q = strings.join('?')
    if (q.trim() === 'select 1') return Promise.resolve([{ '?column?': 1 }])
    if (q.includes('as accounts')) return Promise.resolve([k])
    if (q.includes('generate_series')) return Promise.resolve([{ day: '2026-12-06', accounts: 1, questions: 4, requests: 0 }])
    if (q.includes('as calls')) return Promise.resolve([{ calls: 4, ai: 0, offline: 4, errors: 4, unhelpful: 0 }])
    if (q.includes('group by 1')) return Promise.resolve([{ intent: 'travel', n: 2 }])
    if (q.includes("step = 'keep_alive'")) return Promise.resolve(cronAt ? [{ started_at: new Date(cronAt), ok: cronOk }] : [])
    return Promise.resolve([])
  }) as unknown as Parameters<typeof getInsights>[0]
  ;(db as unknown as { unsafe: (s: string) => string }).unsafe = (s) => s
  return db
}

const base = { accounts: 1, new7d: 1, active7d: 1, open_requests: 2, overdue: 1, median_reply_h: null, q7: 4, q7_ai: 0, fb_n: 3, fb_yes: 3, push_devices: 0, push_sent7d: 0, ai_today: 4, open_errors: 0, open_problems: 1 }

beforeEach(() => { pushOn = false })

describe('getInsights', () => {
  it('flags overdue requests, feedback, provider fallbacks and missing push keys', async () => {
    const r = await getInsights(fakeDb(base, '2026-12-06T11:15:00Z'), NOW)
    const titles = r.attention.map((a) => a.title)
    expect(titles[0]).toBe('1 request waiting over 24 hours')
    expect(titles).toContain('1 feedback report to read')
    expect(titles.some((t) => t.startsWith('Ask NHR fell back offline 4 times'))).toBe(true)
    expect(titles).toContain('Reminders are off')
    expect(r.health.cron).toMatchObject({ ok: true })
    expect(r.health.ai).toEqual({ configured: true, usedToday: 4, cap: 45 })
  })

  it('hides rates until there are at least five answers', async () => {
    const small = await getInsights(fakeDb(base, '2026-12-06T11:15:00Z'), NOW)
    expect(small.kpis.helpfulRate).toBeNull()
    expect(small.kpis.aiShare).toBeNull()
    const big = await getInsights(fakeDb({ ...base, fb_n: 10, fb_yes: 8, q7: 20, q7_ai: 15 }, '2026-12-06T11:15:00Z'), NOW)
    expect(big.kpis.helpfulRate).toBe(80)
    expect(big.kpis.aiShare).toBe(75)
  })

  it('raises an urgent item when scheduled jobs stop', async () => {
    pushOn = true
    const r = await getInsights(fakeDb({ ...base, overdue: 0 }, '2026-12-06T02:00:00Z'), NOW)
    expect(r.attention[0]).toMatchObject({ level: 'urgent', title: 'Scheduled jobs are not running' })
    expect(r.attention.map((a) => a.title)).not.toContain('Reminders are off')
  })
})
