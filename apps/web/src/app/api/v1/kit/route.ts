// Author: Nahid Hasan Rayan (NHR)
import { route, cachedJson } from '@/lib/server/http'
import { getKit } from '@/lib/server/repo'

export const GET = route({ name: 'kit', auth: 'none', rate: { scope: 'kit', max: 300, windowSec: 60 } }, async ({ req, requestId }) =>
  cachedJson(req, await getKit(), requestId))
