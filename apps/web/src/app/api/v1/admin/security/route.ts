// Author: Nahid Hasan Rayan (NHR)
// Security overview: headline numbers, 14-day trend, accounts locked now, attacker profiles by
// address, blocked addresses and this admin's alert level.
import { route, json, clientIp } from '@/lib/server/http'
import { requireAdmin } from '@/lib/server/auth'
import { sql } from '@/lib/server/sql'
import { getAlertLevel, listBlocked, securityOverview, sources } from '@/lib/server/security'
import { webPushSender } from '@/lib/server/push'

export const GET = route({ name: 'admin.security', auth: 'user', rate: { scope: 'admin.security', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, req }) => {
    const admin = await requireAdmin(user)
    const db = sql()
    const [overview, attackers, blocked, level] = await Promise.all([securityOverview(db), sources(db), listBlocked(db), getAlertLevel(db, admin.id)])
    return json({ ...overview, attackers, blocked, alerts: { level, pushReady: webPushSender() !== null }, you: clientIp(req) })
  })
