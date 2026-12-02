// Author: Nahid Hasan Rayan (NHR)
import { LocaleSchema } from '@payung/contract'
import { buildSearchIndex } from '@payung/engine/search'
import { route, cachedJson } from '@/lib/server/http'
import { ApiError } from '@/lib/server/errors'
import { getSources } from '@/lib/server/repo'

export const GET = route({ name: 'search-index', auth: 'none', rate: { scope: 'search-index', max: 300, windowSec: 60 } }, async ({ req, requestId, url }) => {
  const locale = LocaleSchema.safeParse(url.searchParams.get('locale') ?? 'en')
  if (!locale.success) throw new ApiError('VALIDATION', 'Unknown locale.')
  return cachedJson(req, buildSearchIndex(locale.data, await getSources()), requestId)
})
