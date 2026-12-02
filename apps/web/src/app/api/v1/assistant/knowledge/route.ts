// Author: Nahid Hasan Rayan (NHR)
import { buildKnowledgePack } from '@payung/engine/search'
import { route, cachedJson } from '@/lib/server/http'
import { getSources } from '@/lib/server/repo'

export const GET = route({ name: 'assistant.knowledge', auth: 'none', rate: { scope: 'knowledge', max: 300, windowSec: 60 } }, async ({ req, requestId }) =>
  cachedJson(req, buildKnowledgePack(await getSources()), requestId))
