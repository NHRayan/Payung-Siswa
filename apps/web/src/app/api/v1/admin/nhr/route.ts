// Author: Nahid Hasan Rayan (NHR)
// Ask NHR review queue: a week of numbers and the questions grouped by meaning.
import { route, json } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { sql } from '@/lib/server/sql'
import { reviewClusters, reviewOverview, ReviewStatus } from '@/lib/server/nhr-store'

export const GET = route({ name: 'admin.nhr', auth: 'user', rate: { scope: 'admin.nhr', max: 60, windowSec: 60, by: 'user' } },
  async ({ user, url }) => {
    await requireAdmin(user)
    const status = ReviewStatus.catch('needs_review').parse(url.searchParams.get('status') ?? 'needs_review')
    const q = url.searchParams.get('q')?.trim().slice(0, 80) || null
    const db = sql()
    const [overview, clusters] = await Promise.all([reviewOverview(db), reviewClusters(db, status, q)])
    return json({ overview, clusters })
  })
