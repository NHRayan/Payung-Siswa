// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { route } from '@/lib/server/http'
import { sql } from '@/lib/server/sql'
import { removeSubscription } from '@/lib/server/push'

const Body = z.object({ endpoint: z.string().url().max(1000) })

export const POST = route<z.infer<typeof Body>>({ name: 'push.unsubscribe', auth: 'user', stateChanging: true, body: Body, maxBytes: 2_048,
  rate: { scope: 'push.unsubscribe', max: 30, windowSec: 600, by: 'user' } },
  async ({ body, user }) => {
    await removeSubscription(sql(), user!.id, body.endpoint)
    return { ok: true }
  })
