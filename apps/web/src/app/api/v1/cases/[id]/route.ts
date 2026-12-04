// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { pathId, getMyCase } from '@/lib/server/cases'

export const GET = route({ name: 'cases.get', auth: 'user', rate: { scope: 'cases.get', max: 120, windowSec: 60, by: 'user' } },
  async ({ user, url }) => getMyCase(user!.id, pathId(url, 'cases')))
