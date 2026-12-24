// Author: Nahid Hasan Rayan (NHR)
// The concern email (MJIIT Care, FAI Feedback & Enquiries), kept pure so it can be tested and previewed.

export const KINDS = ['complaint', 'concern', 'suggestion', 'compliment'] as const
export const AREAS = ['facilities', 'teaching', 'admin', 'safety', 'welfare', 'it', 'other'] as const
export type Kind = (typeof KINDS)[number]
export type Area = (typeof AREAS)[number]

export interface ConcernDraft { kind: Kind; area: Area; title: string; where: string; when: string; what: string; outcome: string; identify: boolean }

/** The email exactly as it will be sent. Pure, so it can be tested and previewed. */
export function composeConcern(d: ConcernDraft, labels: { kind: string; area: string; care: string }, me: { name: string; matric: string; programme: string; faculty: string } | null) {
  const subject = `[${labels.care}] ${labels.kind}: ${d.title.trim()}`.slice(0, 160)
  const lines = [
    'Dear ' + labels.care + ' team,',
    '',
    `Type: ${labels.kind}`,
    `Area: ${labels.area}`,
    d.where.trim() ? `Where: ${d.where.trim()}` : '',
    d.when ? `When: ${d.when}` : '',
    '',
    'What happened:',
    d.what.trim(),
    d.outcome.trim() ? '' : null,
    d.outcome.trim() ? 'What would help:' : null,
    d.outcome.trim() || null,
    '',
    'Thank you.',
    d.identify && me ? `\n${me.name}\nMatric: ${me.matric}\nProgramme: ${me.programme} (${me.faculty})` : null,
  ].filter((x): x is string => x !== null)
  const body = lines.join('\n').replace(/\n{3,}/g, '\n\n')
  return { subject, body }
}

