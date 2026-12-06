// Author: Nahid Hasan Rayan (NHR)
// Approved answers. GET lists them with how often they were shown and rated. POST writes or
// edits one; published answers reach students within a minute. DELETE ?id= retires one.
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { ApiError } from '@/lib/server/errors'
import { sql } from '@/lib/server/sql'
import { listAnswers, publishAnswer, retireAnswer, PublishSchema } from '@/lib/server/nhr-store'
import type { z } from 'zod'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const GET = route({ name: 'admin.nhr.answers', auth: 'user', rate: { scope: 'admin.nhr', max: 60, windowSec: 60, by: 'user' } },
  async ({ user }) => { await requireAdmin(user); return json({ items: await listAnswers(sql()) }) })

export const POST = route<z.infer<typeof PublishSchema>>({ name: 'admin.nhr.answers.publish', auth: 'user', stateChanging: true, body: PublishSchema, maxBytes: 16_384,
  rate: { scope: 'admin.nhr.write', max: 60, windowSec: 60, by: 'user' } },
  async ({ user, body }) => { const admin = await requireAdmin(user); return json(await publishAnswer(sql(), admin.id, body), 201) })

export const DELETE = route({ name: 'admin.nhr.answers.retire', auth: 'user', stateChanging: true,
  rate: { scope: 'admin.nhr.write', max: 60, windowSec: 60, by: 'user' } },
  async ({ user, url }) => {
    const admin = await requireAdmin(user)
    const id = url.searchParams.get('id') ?? ''
    if (!UUID.test(id)) throw new ApiError('NOT_FOUND', 'Answer not found.')
    return json(await retireAnswer(sql(), admin.id, id))
  })
