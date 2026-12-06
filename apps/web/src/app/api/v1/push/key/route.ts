// Author: Nahid Hasan Rayan (NHR)
// The public half of the VAPID key pair, or null when push is not set up yet.
import { route } from '@/lib/server/http'
import { pushKeys } from '@/lib/server/push'

export const GET = route({ name: 'push.key', auth: 'none', rate: { scope: 'push.key', max: 60, windowSec: 60 } },
  async () => ({ key: pushKeys()?.publicKey ?? null }))
