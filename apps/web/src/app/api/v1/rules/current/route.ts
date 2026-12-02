// Author: Nahid Hasan Rayan (NHR)
import { route, cachedJson } from '@/lib/server/http'
import { getRuleSet } from '@/lib/server/repo'

export const GET = route({ name: 'rules.current', auth: 'none', rate: { scope: 'rules.current', max: 300, windowSec: 60 } }, async ({ req, requestId }) =>
  cachedJson(req, await getRuleSet(), requestId))
