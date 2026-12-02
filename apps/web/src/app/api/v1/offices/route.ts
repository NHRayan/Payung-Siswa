// Author: Nahid Hasan Rayan (NHR)
import { route, cachedJson } from '@/lib/server/http'
import { getOffices } from '@/lib/server/repo'

export const GET = route({ name: 'offices', auth: 'none', rate: { scope: 'offices', max: 300, windowSec: 60 } }, async ({ req, requestId }) =>
  cachedJson(req, await getOffices(), requestId))
