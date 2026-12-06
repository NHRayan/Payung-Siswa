// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/server/env', () => ({ env: () => ({ VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv', VAPID_SUBJECT: 'mailto:x@y.z' }) }))

import { sendDuePush, type ScheduleItem } from '../push'

const NOW = Date.parse('2026-12-14T02:00:00Z') // 10:00 in KL
const item = (key: string, at: string): ScheduleItem => ({ key, at, title: 't', body: 'b', url: '/plan' })

/** A tiny stand-in for postgres.js: routes each tagged query by its text. */
function fakeDb(subs: Array<{ id: string; schedule: ScheduleItem[] }>) {
  const sent = new Set<string>()
  const deleted: string[] = []
  const db = ((strings: TemplateStringsArray | string[], ...vals: unknown[]) => {
    if (!('raw' in strings)) return strings // db(list) helper
    const q = strings.join('?')
    if (q.includes('delete from public.push_subscriptions')) { deleted.push(String(vals[0])); return Promise.resolve([]) }
    if (q.includes('from public.push_subscriptions')) return Promise.resolve(subs.map((s) => ({ ...s, endpoint: `https://push.example/${s.id}`, p256dh: 'k'.repeat(20), auth: 'a'.repeat(10) })))
    if (q.includes('select key from public.push_sent')) return Promise.resolve([...sent].filter((k) => k.startsWith(`${vals[0]}:`)).map((k) => ({ key: k.split(':')[1] })))
    if (q.includes('insert into public.push_sent')) {
      const k = `${vals[0]}:${vals[1]}`
      if (sent.has(k)) return Promise.resolve([])
      sent.add(k); return Promise.resolve([1])
    }
    return Promise.resolve([])
  }) as unknown as Parameters<typeof sendDuePush>[0]
  return { db, sent, deleted }
}

describe('sendDuePush', () => {
  it('sends what is due once, skips the future and the very late', async () => {
    const { db } = fakeDb([{ id: 's1', schedule: [
      item('due', '2026-12-14T09:00:00+08:00'),
      item('future', '2026-12-15T09:00:00+08:00'),
      item('stale', '2026-12-10T09:00:00+08:00'),
    ] }])
    const send = vi.fn(async () => ({}))
    expect(await sendDuePush(db, NOW, send)).toMatchObject({ sent: 1 })
    expect(JSON.parse((send.mock.calls[0] as unknown as [unknown, string])[1])).toMatchObject({ tag: 'due', url: '/plan' })
    // The next hourly tick does not repeat it.
    expect(await sendDuePush(db, NOW + 3600_000, send)).toMatchObject({ sent: 0 })
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('forgets a subscription the push service says is gone', async () => {
    const { db, deleted } = fakeDb([{ id: 's2', schedule: [item('due', '2026-12-14T09:00:00+08:00')] }])
    const send = vi.fn(async () => { throw Object.assign(new Error('gone'), { statusCode: 410 }) })
    expect(await sendDuePush(db, NOW, send)).toMatchObject({ gone: 1, sent: 0 })
    expect(deleted).toEqual(['s2'])
  })
})
