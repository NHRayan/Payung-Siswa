// Author: Nahid Hasan Rayan (NHR)
import { AppointmentBookRequestSchema, type AppointmentBookRequest } from '@payung/contract'
import { route, json } from '@/lib/server/http'
import { bookAppointment, listMyAppointments } from '@/lib/server/cases'

export const GET = route({ name: 'appointments.list', auth: 'user', rate: { scope: 'appointments.list', max: 60, windowSec: 60, by: 'user' } },
  async ({ user }) => ({ items: await listMyAppointments(user!.id) }))

// A booking is a request. Staff confirm it. 10 booking attempts per hour per student.
export const POST = route<AppointmentBookRequest>({ name: 'appointments.book', auth: 'user', stateChanging: true, body: AppointmentBookRequestSchema, maxBytes: 2_048,
  rate: { scope: 'appointments.book', max: 10, windowSec: 3600, by: 'user' } },
  async ({ user, body }) => { const out = await bookAppointment(user!.id, body); return json(out, out.replayed ? 200 : 201) })
