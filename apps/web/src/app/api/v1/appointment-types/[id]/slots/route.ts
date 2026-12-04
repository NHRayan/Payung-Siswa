// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { ApiError } from '@/lib/server/errors'
import { listOpenSlots } from '@/lib/server/cases'

export const GET = route({ name: 'appointment-slots', auth: 'user', rate: { scope: 'appointment-slots', max: 60, windowSec: 60, by: 'user' } },
  async ({ url }) => {
    const id = url.pathname.split('/').filter(Boolean)[3]
    if (!id || !/^[a-z0-9-]{3,40}$/.test(id)) throw new ApiError('NOT_FOUND', 'Not found.')
    return { items: await listOpenSlots(id) }
  })
