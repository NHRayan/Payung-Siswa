// Author: Nahid Hasan Rayan (NHR)
// Saves this device's push subscription and the reminder times it wants. Called again whenever the plan changes.
import { route } from '@/lib/server/http'
import { ApiError } from '@/lib/server/errors'
import { sql } from '@/lib/server/sql'
import { pushKeys, saveSubscription, SubscribeBodySchema, type SubscribeBody } from '@/lib/server/push'

export const POST = route<SubscribeBody>({ name: 'push.subscribe', auth: 'user', stateChanging: true, body: SubscribeBodySchema, maxBytes: 16_384,
  rate: { scope: 'push.subscribe', max: 30, windowSec: 600, by: 'user' } },
  async ({ body, user, req }) => {
    if (!pushKeys()) throw new ApiError('NOT_FOUND', 'Notifications are not set up yet.')
    await saveSubscription(sql(), user!.id, body, req.headers.get('user-agent'))
    return { ok: true, reminders: body.schedule.length }
  })
