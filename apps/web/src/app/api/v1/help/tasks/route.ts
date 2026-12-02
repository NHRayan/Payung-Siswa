// Author: Nahid Hasan Rayan (NHR)
import { route, cachedJson } from '@/lib/server/http'
import { getTasks } from '@/lib/server/repo'

export const GET = route({ name: 'help.tasks', auth: 'none', rate: { scope: 'help.tasks', max: 300, windowSec: 60 } }, async ({ req, requestId }) =>
  cachedJson(req, await getTasks(), requestId))
