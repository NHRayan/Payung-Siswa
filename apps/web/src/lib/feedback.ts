// Author: Nahid Hasan Rayan (NHR)
// Structured feedback travels inside the existing feedback message as short tags, so it needs no
// new table: "[useful 4/5] [easier yes] [recommend maybe] [helps plan,reminders] [ease 4/5]".
// The admin Feedback page reads the tags back into ratings and averages.

export const HELPS = ['plan', 'reminders', 'documents', 'ask', 'academic', 'requests', 'weather'] as const
export type Help = (typeof HELPS)[number]
export type Easier = 'yes' | 'little' | 'no'
export type Recommend = 'yes' | 'maybe' | 'no'

export interface FeedbackInput {
  useful: number | null
  easier: Easier | null
  recommend: Recommend | null
  helps: Help[]
  sender: string
  liked: string
  improve: string
}

export function composeFeedback(f: FeedbackInput): string {
  const tags = [
    f.useful ? `[useful ${f.useful}/5]` : '',
    f.easier ? `[easier ${f.easier}]` : '',
    f.recommend ? `[recommend ${f.recommend}]` : '',
    f.helps.length ? `[helps ${f.helps.join(',')}]` : '',
    f.sender ? `[${f.sender.replace(/[[\]]/g, '')}]` : '',
  ].filter(Boolean).join(' ')
  const body = [
    f.liked.trim() ? `Liked: ${f.liked.trim()}` : '',
    f.improve.trim() ? `Improve: ${f.improve.trim()}` : '',
  ].filter(Boolean).join('\n')
  return `${tags}${body ? `\n${body}` : ''}`.slice(0, 1500)
}

export interface ParsedFeedback {
  useful: number | null
  easier: Easier | null
  recommend: Recommend | null
  helps: string[]
  sender: string | null
  text: string
}

/** Reads the tags back. Older messages ("[ease 4/5] …") still give a 1 to 5 score. */
export function parseFeedback(message: string): ParsedFeedback {
  const useful = /\[(?:useful|ease) ([1-5])\/5\]/.exec(message)
  const easier = /\[easier (yes|little|no)\]/.exec(message)
  const rec = /\[recommend (yes|maybe|no)\]/.exec(message)
  const helps = /\[helps ([a-z,]+)\]/.exec(message)
  const stripped = message.replace(/\[(?:useful|ease) [1-5]\/5\]|\[easier [a-z]+\]|\[recommend [a-z]+\]|\[helps [a-z,]+\]/g, '')
  const sender = /^\s*\[([^\]]*·[^\]]*)\]/.exec(stripped)?.[1]?.trim() ?? null
  const text = message.replace(/\[(?:useful|ease) [1-5]\/5\]|\[easier [a-z]+\]|\[recommend [a-z]+\]|\[helps [a-z,]+\]/g, '').replace(/^\s*\[[^\]]*·[^\]]*\]/, '').trim()
  return {
    useful: useful ? Number(useful[1]) : null,
    easier: (easier?.[1] as Easier | undefined) ?? null,
    recommend: (rec?.[1] as Recommend | undefined) ?? null,
    helps: helps ? helps[1]!.split(',').filter(Boolean) : [],
    sender,
    text,
  }
}

export interface FeedbackSummary { count: number; usefulAvg: number | null; easierYes: number | null; recommendYes: number | null; topHelps: Array<[string, number]> }

/** Averages over the messages that carry each answer; percentages are 0 to 100. */
export function summarise(messages: string[]): FeedbackSummary {
  const ps = messages.map(parseFeedback)
  const u = ps.map((p) => p.useful).filter((n): n is number => n !== null)
  const e = ps.map((p) => p.easier).filter(Boolean)
  const r = ps.map((p) => p.recommend).filter(Boolean)
  const counts = new Map<string, number>()
  ps.forEach((p) => p.helps.forEach((h) => counts.set(h, (counts.get(h) ?? 0) + 1)))
  return {
    count: ps.length,
    usefulAvg: u.length ? Math.round((u.reduce((a, b) => a + b, 0) / u.length) * 10) / 10 : null,
    easierYes: e.length ? Math.round((e.filter((x) => x === 'yes').length / e.length) * 100) : null,
    recommendYes: r.length ? Math.round((r.filter((x) => x === 'yes').length / r.length) * 100) : null,
    topHelps: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
  }
}
