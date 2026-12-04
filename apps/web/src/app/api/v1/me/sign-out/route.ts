// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { endSession } from '@/lib/server/session'

export const POST = route({ name: 'me.sign-out', auth: 'none', stateChanging: true, rate: { scope: 'me.sign-out', max: 30, windowSec: 60 } },
  async () => { await endSession(); return { ok: true } })
