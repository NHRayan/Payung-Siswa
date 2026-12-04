// Author: Nahid Hasan Rayan (NHR)
import { AppointmentActionRequestSchema, type AppointmentActionRequest } from '@payung/contract'
import { route } from '@/lib/server/http'
import { requireStaff } from '@/lib/server/auth'
import { pathId, transitionAppointment } from '@/lib/server/cases'

// confirm, decline, cancel, reschedule, complete, no_show. Scope and state rules are enforced in SQL.
export const POST = route<AppointmentActionRequest>({ name: 'staff.appointment.action', auth: 'user', stateChanging: true, body: AppointmentActionRequestSchema, maxBytes: 1_024,
  rate: { scope: 'staff.appointment.action', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url, body }) => { await requireStaff(user); return transitionAppointment(user!.id, pathId(url, 'appointments'), body, false) })
