// Author: Nahid Hasan Rayan (NHR)
// Integer day math. No Date, no clock. A day is the count of days since 1970-01-01.
const RE = /^(\d{4})-(\d{2})-(\d{2})$/
const MS_PER_DAY = 86_400_000
const KL_OFFSET_MS = 8 * 3_600_000

function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}
export function daysInMonth(y: number, m: number): number {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] as number
}

export function daysFromCivil(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y
  const era = Math.floor(yy / 400)
  const yoe = yy - era * 400
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy
  return era * 146097 + doe - 719468
}

export function civilFromDays(z0: number): [number, number, number] {
  const z = z0 + 719468
  const era = Math.floor(z / 146097)
  const doe = z - era * 146097
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365)
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100))
  const mp = Math.floor((5 * doy + 2) / 153)
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1
  const m = mp < 10 ? mp + 3 : mp - 9
  return [yoe + era * 400 + (m <= 2 ? 1 : 0), m, d]
}

export function isValidDay(s: string): boolean {
  const g = RE.exec(s)
  if (!g) return false
  const y = Number(g[1]), m = Number(g[2]), d = Number(g[3])
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m)
}

export function parseDay(s: string): number {
  const g = RE.exec(s)
  if (!g || !isValidDay(s)) throw new RangeError(`invalid date: ${s}`)
  return daysFromCivil(Number(g[1]), Number(g[2]), Number(g[3]))
}

export function formatDay(n: number): string {
  const [y, m, d] = civilFromDays(n)
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function addDays(s: string, n: number): string {
  return formatDay(parseDay(s) + n)
}
export function diffDays(later: string, earlier: string): number {
  return parseDay(later) - parseDay(earlier)
}

/** Whole calendar months from `from` to `to`. Negative when `to` is earlier. */
export function wholeMonthsBetween(from: string, to: string): number {
  const a = RE.exec(from), b = RE.exec(to)
  if (!a || !b || !isValidDay(from) || !isValidDay(to)) throw new RangeError('invalid date')
  let months = (Number(b[1]) - Number(a[1])) * 12 + (Number(b[2]) - Number(a[2]))
  if (Number(b[3]) < Number(a[3])) months -= 1
  return months
}

/** The Kuala Lumpur calendar day for an instant. KL is UTC+8 with no daylight saving. */
export function klDateFromEpochMs(ms: number): string {
  return formatDay(Math.floor((ms + KL_OFFSET_MS) / MS_PER_DAY))
}
