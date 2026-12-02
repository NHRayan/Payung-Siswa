// Author: Nahid Hasan Rayan (NHR)
import { SyncClaimRequestSchema, type SyncClaimRequest } from '@payung/contract'
import { route } from '@/lib/server/http'
import { claimAll } from '@/lib/server/claim'
import { sql } from '@/lib/server/sql'

export const POST = route<SyncClaimRequest>({
  name: 'sync.claim',
  auth: 'user',
  body: SyncClaimRequestSchema,
  stateChanging: true,
  maxBytes: 32_768,
  rate: { scope: 'sync.claim', max: 120, windowSec: 60, by: 'user' },
}, async ({ body, user }) => {
  const { changes } = await claimAll(sql(), user!.id, body)
  return Response.json({ changes }, { status: 200 })
})
