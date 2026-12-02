// Author: Nahid Hasan Rayan (NHR)
import { AdminSettingsUpdateSchema, type AdminSettingsUpdate } from '@payung/contract'
import { route, json } from '@/lib/server/http'
import { requireAdmin, requireRecentTotp } from '@/lib/server/auth'
import { getAdminSettings, putAdminSettings } from '@/lib/server/admin'
import { sql } from '@/lib/server/sql'

export const GET = route({ name: 'admin.settings', auth: 'user', rate: { scope: 'admin.settings', max: 120, windowSec: 60, by: 'user' } },
  async ({ user }) => {
    await requireAdmin(user)
    return json(await getAdminSettings(sql()))
  })

export const PUT = route<AdminSettingsUpdate>({ name: 'admin.settings.put', auth: 'user', stateChanging: true,
  body: AdminSettingsUpdateSchema, maxBytes: 8_192, rate: { scope: 'admin.settings.put', max: 12, windowSec: 3600, by: 'user' } },
  async ({ user, body }) => {
    const admin = await requireAdmin(user)
    // Flipping maintenance or the assistant mode is destructive enough to require a fresh TOTP.
    requireRecentTotp(admin)
    await putAdminSettings(sql(), admin.id, body.settings)
    return json(await getAdminSettings(sql()))
  })
