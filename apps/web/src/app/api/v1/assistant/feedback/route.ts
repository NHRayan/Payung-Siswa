// Author: Nahid Hasan Rayan (NHR)
// Assistant feedback: thumbs with closed reason codes. The anonymous tally keys on a hashed reply
// id (no user id, no free text, one rating per reply). The same rating also teaches ranking:
// helpful items rise, unhelpful ones sink and the question goes to the admin review queue.
import { z } from 'zod'
import { route, sha256 } from '@/lib/server/http'
import { sql } from '@/lib/server/sql'
import { recordFeedback } from '@/lib/server/nhr-store'

const FeedbackSchema = z.object({
  replyId: z.string().min(1).max(40),
  helpful: z.boolean(),
  reason: z.enum(['wrong', 'unclear', 'missing', 'other']).optional(),
  locale: z.enum(['en', 'ms', 'zh-Hans', 'ar']).optional(),
})

export const POST = route<z.infer<typeof FeedbackSchema>>({ name: 'assistant.feedback', auth: 'optional', stateChanging: true,
  body: FeedbackSchema, maxBytes: 1_024, rate: { scope: 'assistant.feedback', max: 30, windowSec: 3600 } },
  async ({ body }) => {
    const db = sql()
    const replyIdHash = sha256(body.replyId).slice(0, 32)
    const fresh = await db`insert into public.assistant_feedback (reply_id_hash, helpful, reason, locale)
      values (${replyIdHash}, ${body.helpful}, ${body.reason ?? null}, ${body.locale ?? null})
      on conflict (reply_id_hash) do nothing`
    if (fresh.count) await recordFeedback(db, body.replyId, body.helpful, body.reason ?? null).catch(() => undefined)
    return Response.json({ ok: true }, { status: 201 })
  })
