// Author: Nahid Hasan Rayan (NHR)
// Assistant feedback: thumbs with closed reason codes. The reply id is hashed
// before storage (never a content-bearing id), no user id, no free text, and
// the same reply can only be rated once.
import { z } from 'zod'
import { route } from '@/lib/server/http'
import { sha256 } from '@/lib/server/http'
import { sql } from '@/lib/server/sql'

const FeedbackSchema = z.object({
  replyId: z.string().min(1).max(64),
  helpful: z.boolean(),
  reason: z.enum(['wrong', 'unclear', 'missing', 'other']).optional(),
  locale: z.enum(['en', 'ms', 'zh-Hans', 'ar']).optional(),
})

export const POST = route<z.infer<typeof FeedbackSchema>>({ name: 'assistant.feedback', auth: 'optional', stateChanging: true,
  body: FeedbackSchema, maxBytes: 1_024, rate: { scope: 'assistant.feedback', max: 20, windowSec: 3600 } },
  async ({ body }) => {
    const db = sql()
    const replyIdHash = sha256(body.replyId).slice(0, 32)
    await db`insert into public.assistant_feedback (reply_id_hash, helpful, reason, locale)
      values (${replyIdHash}, ${body.helpful}, ${body.reason ?? null}, ${body.locale ?? null})
      on conflict (reply_id_hash) do nothing`
    return Response.json({ ok: true }, { status: 201 })
  })
