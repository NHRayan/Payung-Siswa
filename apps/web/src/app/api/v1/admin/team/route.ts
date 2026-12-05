// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { listTeam, grantRole, listOffices, RoleRequestSchema, type RoleRequest } from '@/lib/server/workspace'

export const GET = route({ name: 'admin.team', auth: 'user', rate: { scope: 'admin.team', max: 60, windowSec: 60, by: 'user' } },
  async ({ user }) => { await requireAdmin(user); const [items, offices] = await Promise.all([listTeam(), listOffices()]); return { items, offices } })

export const POST = route<RoleRequest>({ name: 'admin.team.grant', auth: 'user', stateChanging: true, body: RoleRequestSchema, maxBytes: 1_024,
  rate: { scope: 'admin.team.grant', max: 30, windowSec: 600, by: 'user' } },
  async ({ user, body }) => { const admin = await requireAdmin(user); return grantRole(admin.id, body) })
