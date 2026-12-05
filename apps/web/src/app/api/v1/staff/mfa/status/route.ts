// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { mfaStatus } from '@/lib/server/session'

export const GET = route({ name: 'staff.mfa.status', auth: 'user', rate: { scope: 'staff.mfa.status', max: 60, windowSec: 60, by: 'user' } },
  async ({ user }) => mfaStatus(user!.id))
