// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { revokeRole, RevokeRequestSchema, type RevokeRequest } from '@/lib/server/workspace'

export const POST = route<RevokeRequest>({ name: 'admin.team.revoke', auth: 'user', stateChanging: true, body: RevokeRequestSchema, maxBytes: 1_024,
  rate: { scope: 'admin.team.revoke', max: 30, windowSec: 600, by: 'user' } },
  async ({ user, body }) => { const admin = await requireAdmin(user); return revokeRole(admin.id, body) })
