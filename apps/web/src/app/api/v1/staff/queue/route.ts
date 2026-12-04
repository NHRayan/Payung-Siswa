// Author: Nahid Hasan Rayan (NHR)
import { CASE_STATUSES } from '@payung/contract'
import { route } from '@/lib/server/http'
import { requireStaff } from '@/lib/server/auth'
import { ApiError } from '@/lib/server/errors'
import { decodeCursor, staffQueue } from '@/lib/server/cases'

export const GET = route({ name: 'staff.queue', auth: 'user', rate: { scope: 'staff.queue', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url }) => {
    await requireStaff(user)
    const status = url.searchParams.get('status')
    if (status && !(CASE_STATUSES as readonly string[]).includes(status)) throw new ApiError('VALIDATION', 'Unknown status.')
    return staffQueue(user!.id, { status, cursor: decodeCursor(url.searchParams.get('cursor')), limit: 25 })
  })
