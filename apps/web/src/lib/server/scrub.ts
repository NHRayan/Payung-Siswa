// Author: Nahid Hasan Rayan (NHR)
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const PASSPORT = /\b[A-Z]{1,2}\d{6,9}\b/gi
// Malaysian NRIC-style runs: 12 digits, with or without dashes.
const NRIC = /\b\d{6}[-\s]?\d{2}[-\s]?\d{4}\b/g
const PHONE = /(?:\+?\d[\s().-]?){8,15}\d/g
// Fine amounts: "RM150", "RM 1,170", "rm1.2k" — amounts belong to rule text, never to stored free text.
const MONEY = /\brm\s?\d[\d.,]*(k)?\b/gi

/** Removes emails, phone numbers, passport-like strings, NRIC-style ids and RM amounts from free text before it is stored. */
export function scrubText(s: string): string {
  return s.replace(EMAIL, '[email]').replace(NRIC, '[id]').replace(PASSPORT, '[id]').replace(PHONE, '[phone]').replace(MONEY, '[amount]')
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
