// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { buildExport } from '@/lib/server/me'
import { sql } from '@/lib/server/sql'

export const GET = route({
  name: 'me.export',
  auth: 'user',
  rate: { scope: 'me.export', max: 10, windowSec: 3600, by: 'user' },
}, async ({ user, requestId }) => {
  const bundle = await buildExport(sql(), user!.id)
  const body = JSON.stringify(bundle, null, 2)
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="payung-siswa-data-${user!.id.slice(0, 8)}.json"`,
      'cache-control': 'no-store',
      'x-request-id': requestId,
    },
  })
})
