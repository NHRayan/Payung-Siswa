// Author: Nahid Hasan Rayan (NHR)
import { route, json } from '@/lib/server/http'
import { requireStaff } from '@/lib/server/auth'
import { listAvailability, createSlots, SlotsRequestSchema, type SlotsRequest } from '@/lib/server/workspace'

export const GET = route({ name: 'staff.slots', auth: 'user', rate: { scope: 'staff.slots', max: 120, windowSec: 60, by: 'user' } },
  async ({ user }) => { await requireStaff(user); return listAvailability(user!.id) })

export const POST = route<SlotsRequest>({ name: 'staff.slots.create', auth: 'user', stateChanging: true, body: SlotsRequestSchema, maxBytes: 2_048,
  rate: { scope: 'staff.slots.create', max: 30, windowSec: 600, by: 'user' } },
  async ({ user, body }) => { await requireStaff(user); return json(await createSlots(user!.id, body), 201) })
