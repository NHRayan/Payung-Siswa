// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { listAppointmentTypes } from '@/lib/server/cases'

export const GET = route({ name: 'appointment-types', auth: 'user', rate: { scope: 'appointment-types', max: 60, windowSec: 60, by: 'user' } },
  async () => ({ items: await listAppointmentTypes() }))
