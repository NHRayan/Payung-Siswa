// Author: Nahid Hasan Rayan (NHR)
import { ClientErrorSchema, type ClientError } from '@payung/contract'
import { route } from '@/lib/server/http'
import { reportError } from '@/lib/server/errors'

export const POST = route<ClientError>({ name: 'telemetry.errors', auth: 'optional', body: ClientErrorSchema, stateChanging: true,
  rate: { scope: 'telemetry-err', max: 30, windowSec: 60 } }, async ({ body, requestId, user }) => {
  await reportError({ source: 'client', route: body.route, message: body.message, stack: body.stack, requestId, userId: user?.id, context: { release: body.release } })
  return new Response(null, { status: 204 })
})
