// Author: Nahid Hasan Rayan (NHR)
import { klDateFromEpochMs } from '@payung/engine'

const DAY = 86_400_000
const KL = 8 * 3_600_000

export const klToday = (nowMs: number): string => klDateFromEpochMs(nowMs)

/** Monday 03:00 Kuala Lumpur of the current week, as epoch ms. If it is earlier than that this week, the previous Monday. */
export function klWeekStartMs(nowMs: number): number {
  const local = nowMs + KL
  const dayNum = Math.floor(local / DAY)
  const dow = (dayNum + 4) % 7 // 1970-01-01 was a Thursday. 0 = Sunday
  const sinceMonday = (dow + 6) % 7
  let start = (dayNum - sinceMonday) * DAY + 3 * 3_600_000
  if (local < start) start -= 7 * DAY
  return start - KL
}
