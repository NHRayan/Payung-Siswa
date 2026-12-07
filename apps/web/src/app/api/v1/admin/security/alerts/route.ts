// Author: Nahid Hasan Rayan (NHR)
// Which security alerts reach this admin's devices, and a test alert to check they arrive.
import { z } from 'zod'
import { route } from '@/lib/server/http'
import { ApiError } from '@/lib/server/errors'
import { requireAdmin } from '@/lib/server/auth'
import { sql } from '@/lib/server/sql'
import { setAlertLevel } from '@/lib/server/security'
import { webPushSender } from '@/lib/server/push'

const Body = z.object({ level: z.enum(['critical', 'high', 'medium', 'all']).optional(), test: z.boolean().optional() }).strict()

export const POST = route<z.infer<typeof Body>>({ name: 'admin.security.alerts', auth: 'user', stateChanging: true, body: Body, maxBytes: 256,
  rate: { scope: 'admin.security.alerts', max: 20, windowSec: 600, by: 'user' } },
  async ({ user, body }) => {
    const admin = await requireAdmin(user)
    const db = sql()
    if (body.level) await setAlertLevel(db, admin.id, body.level)
    if (body.test) {
      const send = webPushSender()
      if (!send) throw new ApiError('CONFLICT', 'Push alerts need the VAPID keys set in Vercel first.')
      const subs = await db<{ endpoint: string; p256dh: string; auth: string }[]>`select endpoint, p256dh, auth from public.push_subscriptions where user_id = ${admin.id}`
      if (!subs.length) throw new ApiError('VALIDATION', 'Turn on alerts on this device first.')
      const payload = JSON.stringify({ title: 'Payung security alerts work', body: 'You will be told here when someone attacks Payung.', url: '/staff/security', tag: 'sec-test' })
      await Promise.all(subs.map((s) => send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload).catch(() => undefined)))
      return { ok: true, sent: subs.length }
    }
    return { ok: true }
  })
