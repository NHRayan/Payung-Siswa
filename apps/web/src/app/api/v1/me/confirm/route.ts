// Author: Nahid Hasan Rayan (NHR)
import { route } from '@/lib/server/http'
import { env } from '@/lib/server/env'
import { ApiError } from '@/lib/server/errors'
import { confirmLink, isConfirmType, safeNextPath } from '@/lib/server/session'

const redirectTo = (path: string): Response =>
  new Response(null, { status: 303, headers: { location: new URL(path, env().SITE_URL).toString(), 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } })

// Opened from the email link. Not state-changing in the CSRF sense: a top-level navigation carries no Origin.
export const GET = route({ name: 'me.confirm', auth: 'none', rate: { scope: 'me.confirm', max: 20, windowSec: 600 } }, async ({ url }) => {
  const tokenHash = url.searchParams.get('token_hash')
  const type = url.searchParams.get('type')
  // Supabase's standard link signs in on its side and puts the tokens in the fragment. Browsers keep the
  // fragment across this redirect, so the callback page can finish the sign-in.
  if (!tokenHash) return redirectTo('/en/auth/callback')
  if (tokenHash.length > 256 || !isConfirmType(type)) return redirectTo('/sign-in?mode=signin&error=link')
  try {
    await confirmLink(tokenHash, type)
  } catch (e) {
    if (e instanceof ApiError) return redirectTo('/sign-in?mode=signin&error=link')
    throw e
  }
  return redirectTo(safeNextPath(url.searchParams.get('next'), '/home'))
})
