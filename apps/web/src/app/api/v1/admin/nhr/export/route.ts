// Author: Nahid Hasan Rayan (NHR)
// Training dataset download: approved answers plus well-rated replies, redacted, chat-format
// JSONL. Needs an authenticator check from the last 10 minutes and is audited.
import { route } from '@/lib/server/http'
import { requireAdmin, requireRecentTotp } from '@/lib/server/auth'
import { sql } from '@/lib/server/sql'
import { exportDataset } from '@/lib/server/nhr-store'

export const GET = route({ name: 'admin.nhr.export', auth: 'user', rate: { scope: 'admin.nhr.export', max: 10, windowSec: 600, by: 'user' } },
  async ({ user }) => {
    const admin = await requireAdmin(user)
    requireRecentTotp(admin)
    const { jsonl } = await exportDataset(sql(), admin.id)
    const day = new Date().toISOString().slice(0, 10)
    return new Response(jsonl, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'content-disposition': `attachment; filename="ask-nhr-dataset-${day}.jsonl"`, 'cache-control': 'no-store' } })
  })
