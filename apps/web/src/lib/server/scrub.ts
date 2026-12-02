// Author: Nahid Hasan Rayan (NHR)
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const PASSPORT = /\b[A-Z]{1,2}\d{6,9}\b/gi
const PHONE = /(?:\+?\d[\s().-]?){8,15}\d/g

/** Removes emails, phone numbers and passport-like strings from free text before it is stored. */
export function scrubText(s: string): string {
  return s.replace(EMAIL, '[email]').replace(PASSPORT, '[id]').replace(PHONE, '[phone]')
}

export function looksSensitive(s: string): boolean {
  return scrubText(s) !== s
}

/** Search text is stored only when it is short and carries no personal pattern. Otherwise the caller counts it without text. */
export function normalizeQuery(q: string): string | null {
  const n = q.toLowerCase().normalize('NFKC').trim().replace(/\s+/g, ' ')
  if (!n || n.length > 60 || looksSensitive(n)) return null
  return n
}
