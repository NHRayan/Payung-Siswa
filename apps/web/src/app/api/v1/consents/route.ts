// Author: Nahid Hasan Rayan (NHR)
import { ConsentsUpsertRequestSchema, type ConsentsUpsertRequest } from '@payung/contract'
import { route } from '@/lib/server/http'
import { upsertConsents } from '@/lib/server/account'
import { sql } from '@/lib/server/sql'

export const POST = route<ConsentsUpsertRequest>({ name: 'consents', auth: 'user', stateChanging: true, body: ConsentsUpsertRequestSchema, maxBytes: 2_048,
  rate: { scope: 'consents', max: 10, windowSec: 3600, by: 'user' } },
  async ({ user, body }) => upsertConsents(sql(), user!.id, body))
