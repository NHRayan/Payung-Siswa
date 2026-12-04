// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { requireStaff } from '@/lib/server/auth'
import { pathId, getStaffCase } from '@/lib/server/cases'

export const GET = route({ name: 'staff.case', auth: 'user', rate: { scope: 'staff.case', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url }) => { await requireStaff(user); return getStaffCase(user!.id, pathId(url, 'cases')) })
