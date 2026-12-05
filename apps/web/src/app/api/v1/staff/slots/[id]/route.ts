// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { requireStaff } from '@/lib/server/auth'
import { pathId } from '@/lib/server/cases'
import { removeSlot } from '@/lib/server/workspace'

export const DELETE = route({ name: 'staff.slots.remove', auth: 'user', stateChanging: true, rate: { scope: 'staff.slots.remove', max: 60, windowSec: 60, by: 'user' } },
  async ({ user, url }) => { await requireStaff(user); return removeSlot(user!.id, pathId(url, 'slots')) })
