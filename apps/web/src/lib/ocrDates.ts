// Author: Nahid Hasan Rayan (NHR)
// Finds likely expiry dates in text read from a document photo.
// Pure and synchronous so it can be tested without the OCR runtime.

const MONTHS: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, MAC: 3, APR: 4, MAY: 5, MEI: 5, JUN: 6, JUL: 7, AUG: 8, OGO: 8,
  SEP: 9, OCT: 10, OKT: 10, NOV: 11, DEC: 12, DIS: 12,
}

const EXPIRY_WORDS = /(EXPIR|EXP\b|VALID\s*(UNTIL|TILL|TO)|TAMAT|SAH\s*HINGGA|DATE\s*OF\s*EXPIRY|TARIKH\s*(TAMAT|LUPUT)|TO\s*:)/i
const ISSUE_OR_BIRTH_WORDS = /(ISSUED?|ISSUE\s*DATE|DATE\s*OF\s*ISSUE|\bDOB\b|DATE\s*OF\s*BIRTH|\bBIRTH\b|\bBORN\b|TARIKH\s*LAHIR)/i

export interface DateCandidate {
  date: string
  nearExpiryWord: boolean
  /** Read from a passport's machine-readable lines, the most reliable source. */
  mrz?: boolean
  /** Issue and birth dates are retained for diagnostics but never suggested as an expiry. */
  excluded?: boolean
}

function iso(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000
  if (m < 1 || m > 12 || d < 1) return null
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  if (d > last || y < 2000 || y > 2100) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function firstMatchIndex(source: string, pattern: RegExp): number {
  const regex = new RegExp(pattern.source, 'i')
  const match = regex.exec(source)
  return match?.index ?? -1
}

function lastMatchIndex(source: string, pattern: RegExp): number {
  const regex = new RegExp(pattern.source, 'gi')
  let last = -1
  for (const match of source.matchAll(regex)) last = match.index ?? last
  return last
}

function nearestLabel(
  line: string,
  index: number,
  matchLength: number,
  previousLines: string[],
): { nearExpiryWord: boolean; excluded: boolean } {
  const before = line.slice(0, index)
  const after = line.slice(index + matchLength, index + matchLength + 48)

  const expiryBefore = lastMatchIndex(before, EXPIRY_WORDS)
  const issueBefore = lastMatchIndex(before, ISSUE_OR_BIRTH_WORDS)

  // A label before a date is the strongest relationship. It also distinguishes two
  // dates printed on the same row, such as an issue date and a separate expiry date.
  if (expiryBefore >= 0 || issueBefore >= 0) {
    return {
      nearExpiryWord: expiryBefore > issueBefore,
      excluded: issueBefore >= expiryBefore,
    }
  }

  const expiryAfter = firstMatchIndex(after, EXPIRY_WORDS)
  const issueAfter = firstMatchIndex(after, ISSUE_OR_BIRTH_WORDS)

  if (expiryAfter >= 0 || issueAfter >= 0) {
    return {
      nearExpiryWord: expiryAfter >= 0 && (issueAfter < 0 || expiryAfter < issueAfter),
      excluded: issueAfter >= 0 && (expiryAfter < 0 || issueAfter <= expiryAfter),
    }
  }

  // Only use the nearest preceding non-empty line.
  // Do not carry an expiry/birth label across another date or value.
  const previous = previousLines[0]
  if (previous) {
    const expiry = lastMatchIndex(previous, EXPIRY_WORDS)
    const issue = lastMatchIndex(previous, ISSUE_OR_BIRTH_WORDS)

    if (expiry >= 0 || issue >= 0) {
      return {
        nearExpiryWord: expiry > issue,
        excluded: issue >= expiry,
      }
    }
  }

  return { nearExpiryWord: false, excluded: false }
}

/** Passport machine-readable zone: the second line holds birth date, sex, then expiry (YYMMDD). */
function mrzExpiries(text: string): string[] {
  const out: string[] = []
  for (const raw of text.toUpperCase().split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, '').replace(/[«‹]/g, '<')
    if (line.length < 28 || !line.includes('<')) continue

    for (const match of line.matchAll(/(\d{6})[0-9<][MFX<](\d{6})/g)) {
      const expiry = match[2]!
      const date = iso(
        2000 + Number(expiry.slice(0, 2)),
        Number(expiry.slice(2, 4)),
        Number(expiry.slice(4, 6)),
      )
      if (date) out.push(date)
    }
  }
  return out
}

export function findDates(text: string): DateCandidate[] {
  const out: DateCandidate[] = mrzExpiries(text).map((date) => ({
    date,
    nearExpiryWord: true,
    mrz: true,
  }))

  // OCR often reads 0 as O and 1 as I or l. Fix this only inside date-shaped runs
  // with at least four real digits to avoid corrupting ordinary words.
  const lines = text.toUpperCase()
    .replace(/[0-9OQIL|][0-9OQIL|./-]{5,}[0-9OQIL|]/g, (token) =>
      (token.match(/\d/g)?.length ?? 0) >= 4
        ? token.replace(/[OQ]/g, '0').replace(/[IL|]/g, '1')
        : token)
    .split(/\r?\n/)

  lines.forEach((line, index) => {
    const previousLines = [lines[index - 1], lines[index - 2]].filter((value): value is string => Boolean(value))

    const add = (date: string | null, match: RegExpMatchArray) => {
      if (!date || match.index == null) return
      const context = nearestLabel(line, match.index, match[0].length, previousLines)
      out.push({ date, ...context })
    }

    for (const match of line.matchAll(/\b(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4}|\d{2})\b/g)) {
      add(iso(Number(match[3]), Number(match[2]), Number(match[1])), match)
    }

    for (const match of line.matchAll(/\b(\d{4})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{1,2})\b/g)) {
      add(iso(Number(match[1]), Number(match[2]), Number(match[3])), match)
    }

    for (const match of line.matchAll(/\b(\d{1,2})\s*[ ./-]?\s*([A-Z]{3})[A-Z]*\s*[ ./,-]?\s*(\d{4})\b/g)) {
      const month = MONTHS[match[2]!]
      if (month) add(iso(Number(match[3]), month, Number(match[1])), match)
    }
  })

  return out
}

export interface Suggestion {
  date: string
  reason: 'mrz' | 'label' | 'future'
  expired: boolean
}

/**
 * Suggestions are ordered by evidence, not by whether the date is in the future.
 * A labelled expiry or passport MRZ date is retained even when expired.
 * Unlabelled past dates are not offered because they are often birth or issue dates.
 */
export function suggestExpiries(text: string, today: string, max = 6): Suggestion[] {
  const all = findDates(text)
  const seen = new Set<string>()
  const out: Suggestion[] = []

  const add = (date: string, reason: Suggestion['reason']) => {
    if (seen.has(date)) return
    seen.add(date)
    out.push({ date, reason, expired: date < today })
  }

  all.filter((candidate) => candidate.mrz && !candidate.excluded)
    .map((candidate) => candidate.date)
    .sort().reverse()
    .forEach((date) => add(date, 'mrz'))

  all.filter((candidate) => candidate.nearExpiryWord && !candidate.mrz && !candidate.excluded)
    .map((candidate) => candidate.date)
    .sort().reverse()
    .forEach((date) => add(date, 'label'))

  all.filter((candidate) => !candidate.nearExpiryWord && !candidate.excluded && candidate.date >= today)
    .map((candidate) => candidate.date)
    .sort().reverse()
    .forEach((date) => add(date, 'future'))

  return out.slice(0, max)
}

/** The single most likely expiry, or null. Labelled expired dates remain eligible. */
export function pickExpiry(text: string, today: string): string | null {
  return suggestExpiries(text, today, 1)[0]?.date ?? null
}