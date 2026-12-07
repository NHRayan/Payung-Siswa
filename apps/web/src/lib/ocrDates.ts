// Author: Nahid Hasan Rayan (NHR)
// Finds the most likely expiry date in text read from a document photo.
// Pure and synchronous so it can be tested without the OCR runtime.

const MONTHS: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, MAC: 3, APR: 4, MAY: 5, MEI: 5, JUN: 6, JUL: 7, AUG: 8, OGO: 8,
  SEP: 9, OCT: 10, OKT: 10, NOV: 11, DEC: 12, DIS: 12,
}
const EXPIRY_WORDS = /(EXPIR|EXP\b|VALID\s*(UNTIL|TILL|TO)|TAMAT|SAH\s*HINGGA|DATE\s*OF\s*EXPIRY|TARIKH\s*TAMAT|TO\s*:)/

export interface DateCandidate {
  date: string
  nearExpiryWord: boolean
  /** Read from a passport's machine-readable lines, the most reliable source. */
  mrz?: boolean
}

function iso(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000
  if (m < 1 || m > 12 || d < 1) return null
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  if (d > last || y < 2000 || y > 2100) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** Passport machine-readable zone: the second line holds birth date, sex, then expiry (YYMMDD). */
function mrzExpiries(text: string): string[] {
  const out: string[] = []
  for (const raw of text.toUpperCase().split(/\n/)) {
    const line = raw.replace(/\s+/g, '').replace(/[«‹]/g, '<')
    if (line.length < 28 || !line.includes('<')) continue
    for (const m of line.matchAll(/(\d{6})[0-9<][MFX<](\d{6})/g)) {
      const e = m[2]!
      const v = iso(2000 + Number(e.slice(0, 2)), Number(e.slice(2, 4)), Number(e.slice(4, 6)))
      if (v) out.push(v)
    }
  }
  return out
}

export function findDates(text: string): DateCandidate[] {
  const out: DateCandidate[] = mrzExpiries(text).map((date) => ({ date, nearExpiryWord: true, mrz: true }))
  // OCR often reads 0 as O and 1 as I or l. Fix that only inside date-shaped runs with at least four real digits.
  const lines = text.toUpperCase().replace(/[0-9OQIL|][0-9OQIL|./-]{5,}[0-9OQIL|]/g, (tok) =>
    (tok.match(/\d/g)?.length ?? 0) >= 4 ? tok.replace(/[OQ]/g, '0').replace(/[IL|]/g, '1') : tok).split(/\n/)
  lines.forEach((line, i) => {
    const near = EXPIRY_WORDS.test(line) || (i > 0 && EXPIRY_WORDS.test(lines[i - 1] ?? ''))
    const push = (v: string | null) => { if (v) out.push({ date: v, nearExpiryWord: near }) }
    for (const m of line.matchAll(/\b(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4}|\d{2})\b/g)) push(iso(Number(m[3]), Number(m[2]), Number(m[1])))
    for (const m of line.matchAll(/\b(\d{4})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{1,2})\b/g)) push(iso(Number(m[1]), Number(m[2]), Number(m[3])))
    for (const m of line.matchAll(/\b(\d{1,2})\s*[ ./-]?\s*([A-Z]{3})[A-Z]*\s*[ ./,-]?\s*(\d{4})\b/g)) {
      const mon = MONTHS[m[2]!]
      if (mon) push(iso(Number(m[3]), mon, Number(m[1])))
    }
  })
  return out
}

export interface Suggestion { date: string; reason: 'mrz' | 'label' | 'future' }

/**
 * Dates worth offering, best first: next to an expiry word, then other future dates (latest first).
 * Past dates are never offered: an expiry in the past is almost always a date of issue or birth.
 * Nothing is filled in for the student; they tap the one printed as the expiry, or type it.
 */
export function suggestExpiries(text: string, today: string, max = 4): Suggestion[] {
  const all = findDates(text)
  const seen = new Set<string>()
  const out: Suggestion[] = []
  const add = (date: string, reason: Suggestion['reason']) => { if (!seen.has(date) && date >= today) { seen.add(date); out.push({ date, reason }) } }
  all.filter((c) => c.mrz).map((c) => c.date).sort().reverse().forEach((d) => add(d, 'mrz'))
  all.filter((c) => c.nearExpiryWord).map((c) => c.date).sort().reverse().forEach((d) => add(d, 'label'))
  all.map((c) => c.date).sort().reverse().forEach((d) => add(d, 'future'))
  return out.slice(0, max)
}

/** The single most likely expiry, or null. Never a past date. */
export function pickExpiry(text: string, today: string): string | null {
  return suggestExpiries(text, today, 1)[0]?.date ?? null
}
