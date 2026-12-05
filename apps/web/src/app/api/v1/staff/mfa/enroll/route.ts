// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { mfaEnroll } from '@/lib/server/session'

export const POST = route({ name: 'staff.mfa.enroll', auth: 'user', stateChanging: true, rate: { scope: 'staff.mfa.enroll', max: 10, windowSec: 600, by: 'user' } },
  async ({ user }) => mfaEnroll(user!.id))
