// Author: Nahid Hasan Rayan (NHR)
import { APPOINTMENT_STATUSES } from '@payung/contract'
import { route } from '@/lib/server/http'
import { requireStaff } from '@/lib/server/auth'
import { ApiError } from '@/lib/server/errors'
import { staffAppointments } from '@/lib/server/cases'

export const GET = route({ name: 'staff.appointments', auth: 'user', rate: { scope: 'staff.appointments', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url }) => {
    await requireStaff(user)
    const status = url.searchParams.get('status')
    if (status && !(APPOINTMENT_STATUSES as readonly string[]).includes(status)) throw new ApiError('VALIDATION', 'Unknown status.')
    return { items: await staffAppointments(user!.id, status) }
  })
