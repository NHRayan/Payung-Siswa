// Author: Nahid Hasan Rayan (NHR)
import { route, cachedJson } from '@/lib/server/http'
import { getConfig } from '@/lib/server/repo'

export const GET = route({ name: 'config', auth: 'none', rate: { scope: 'config', max: 300, windowSec: 60 } }, async ({ req, requestId }) =>
  cachedJson(req, await getConfig(), requestId))
