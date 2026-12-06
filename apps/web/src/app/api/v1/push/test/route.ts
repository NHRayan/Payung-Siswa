// Author: Nahid Hasan Rayan (NHR)
// Sends one notification to this device so the student sees what reminders look like.
import { z } from 'zod'
import { route } from '@/lib/server/http'
import { ApiError } from '@/lib/server/errors'
import { sql } from '@/lib/server/sql'
import { sendTestPush, webPushSender } from '@/lib/server/push'

const Body = z.object({ endpoint: z.string().url().max(1000) })

export const POST = route<z.infer<typeof Body>>({ name: 'push.test', auth: 'user', stateChanging: true, body: Body, maxBytes: 2_048,
  rate: { scope: 'push.test', max: 5, windowSec: 600, by: 'user' } },
  async ({ body, user }) => {
    const send = webPushSender()
    if (!send) throw new ApiError('NOT_FOUND', 'Notifications are not set up yet.')
    const ok = await sendTestPush(sql(), user!.id, body.endpoint, send)
    if (!ok) throw new ApiError('NOT_FOUND', 'Turn notifications on again on this device.')
    return { ok: true }
  })
