// Author: Nahid Hasan Rayan (NHR)
import { AppointmentCancelRequestSchema, type AppointmentCancelRequest } from '@payung/contract'
import { route } from '@/lib/server/http'
import { pathId, transitionAppointment } from '@/lib/server/cases'

export const POST = route<AppointmentCancelRequest>({ name: 'appointments.cancel', auth: 'user', stateChanging: true, body: AppointmentCancelRequestSchema, maxBytes: 512,
  rate: { scope: 'appointments.cancel', max: 20, windowSec: 3600, by: 'user' } },
  async ({ user, url, body }) => transitionAppointment(user!.id, pathId(url, 'appointments'), { action: 'cancel', expectedVersion: body.expectedVersion }, true))
