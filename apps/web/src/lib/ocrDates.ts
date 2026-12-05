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
}

function iso(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000
  if (m < 1 || m > 12 || d < 1) return null
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  if (d > last || y < 2000 || y > 2100) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function findDates(text: string): DateCandidate[] {
  const out: DateCandidate[] = []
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

/** The expiry we suggest: a date next to an expiry word, otherwise the latest date that is not in the past. */
export function pickExpiry(text: string, today: string): string | null {
  const all = findDates(text)
  if (all.length === 0) return null
  const labelled = all.filter((c) => c.nearExpiryWord).map((c) => c.date).sort()
  if (labelled.length) return labelled[labelled.length - 1]!
  const future = all.map((c) => c.date).filter((d) => d >= today).sort()
  if (future.length) return future[future.length - 1]!
  return all.map((c) => c.date).sort().at(-1) ?? null
}
