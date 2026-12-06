// Author: Nahid Hasan Rayan (NHR)
// One group of similar questions: every redacted question and the answer it got. POST marks the
// group fine, dismissed or back to review.
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { sql } from '@/lib/server/sql'
import { clusterDetail, setClusterStatus, ClusterStatusSchema } from '@/lib/server/nhr-store'
import type { z } from 'zod'

export const GET = route({ name: 'admin.nhr.cluster', auth: 'user', rate: { scope: 'admin.nhr', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url }) => { await requireAdmin(user); return json({ items: await clusterDetail(sql(), url.searchParams.get('key') ?? '') }) })

export const POST = route<z.infer<typeof ClusterStatusSchema>>({ name: 'admin.nhr.cluster.status', auth: 'user', stateChanging: true, body: ClusterStatusSchema, maxBytes: 256,
  rate: { scope: 'admin.nhr.write', max: 60, windowSec: 60, by: 'user' } },
  async ({ user, body }) => { const admin = await requireAdmin(user); return json(await setClusterStatus(sql(), admin.id, body)) })
