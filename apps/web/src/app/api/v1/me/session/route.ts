// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { route } from '@/lib/server/http'
import { adoptSession } from '@/lib/server/session'

const Body = z.object({ accessToken: z.string().min(20).max(4096), refreshToken: z.string().min(8).max(512) }).strict()

// Turns the tokens from Supabase's standard email link into HttpOnly session cookies.
export const POST = route<z.infer<typeof Body>>({ name: 'me.session', auth: 'none', stateChanging: true, body: Body, maxBytes: 8_192,
  rate: { scope: 'me.session', max: 20, windowSec: 600 } },
  async ({ body }) => { await adoptSession(body.accessToken, body.refreshToken); return { ok: true } })
