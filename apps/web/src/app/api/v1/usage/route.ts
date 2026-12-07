// Author: Nahid Hasan Rayan (NHR)
// Anonymous page and feature counts. The visitor code is hashed with the day and a server secret,
// so it only tells "same browser, same day": enough to count unique visitors, not to follow anyone.
import { z } from 'zod'
import { route, sha256 } from '@/lib/server/http'
import { env } from '@/lib/server/env'
import { sql } from '@/lib/server/sql'
import { klToday } from '@/lib/server/time'

const UsageSchema = z.object({
  kind: z.enum(['view', 'act']),
  key: z.string().regex(/^[a-z][a-z0-9_/:-]{0,59}$|^\/[a-z0-9_/:-]{0,59}$/),
  anonId: z.string().min(8).max(64),
  locale: z.enum(['en', 'ms', 'zh-Hans', 'ar']).optional(),
})

export const POST = route<z.infer<typeof UsageSchema>>({ name: 'usage', auth: 'none', stateChanging: true, body: UsageSchema, maxBytes: 512,
  rate: { scope: 'usage', max: 240, windowSec: 60 } },
  async ({ body }) => {
    const day = klToday(Date.now())
    const visitor = sha256(`${body.anonId}:${day}:${env().RATE_LIMIT_SALT}`).slice(0, 24)
    await sql()`insert into public.events (day, anon_id, name, props, locale)
      values (${day}, ${visitor}, ${body.kind === 'view' ? 'page_view' : 'feature_use'}, ${sql().json({ key: body.key })}, ${body.locale ?? null})`
    return new Response(null, { status: 204 })
  })
