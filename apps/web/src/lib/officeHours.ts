// Author: Nahid Hasan Rayan (NHR)
// Structured opening hours for the offices on the demo path, evaluated in Asia/Kuala_Lumpur.
// Public holidays are not modelled yet; the UI says so next to the hours.

type Span = [open: string, close: string]
/** Index 0 = Sunday. */
type Week = [Span[], Span[], Span[], Span[], Span[], Span[], Span[]]

export interface OfficeHours {
  id: 'utm-international' | 'mjiit-office' | 'pku' | 'utmkl-library' | 'utmdigital-kl' | 'menara-razak-library'
  /** Shown in Home's Open right now */
  home?: boolean
  week: Week
  phone: string | null
  email: string | null
  emergency24h: boolean
}

const MON_THU_UTMI: Span[] = [['09:00', '12:45'], ['14:00', '16:30']]
const FRI_UTMI: Span[] = [['09:00', '12:15'], ['14:45', '16:30']]
const MON_THU_MJIIT: Span[] = [['08:30', '13:00'], ['14:00', '16:00']]
const FRI_MJIIT: Span[] = [['08:30', '12:30'], ['14:30', '16:00']]
const OFFICE_DAY: Span[] = [['08:00', '17:00']]

export const OFFICE_HOURS: OfficeHours[] = [
  { id: 'utm-international', home: true, week: [[], MON_THU_UTMI, MON_THU_UTMI, MON_THU_UTMI, MON_THU_UTMI, FRI_UTMI, []], phone: null, email: 'isckl@utm.my', emergency24h: false },
  { id: 'mjiit-office', home: true, week: [[], MON_THU_MJIIT, MON_THU_MJIIT, MON_THU_MJIIT, MON_THU_MJIIT, FRI_MJIIT, []], phone: '+60322031517', email: null, emergency24h: false },
  { id: 'pku', home: true, week: [[], OFFICE_DAY, OFFICE_DAY, OFFICE_DAY, OFFICE_DAY, OFFICE_DAY, []], phone: '+60326154457', email: null, emergency24h: true },
  { id: 'utmkl-library', home: true, week: [OFFICE_DAY, [['08:00', '22:15']], [['08:00', '22:15']], [['08:00', '22:15']], [['08:00', '22:15']], [['08:00', '22:15']], OFFICE_DAY], phone: '+60326154301', email: null, emergency24h: false },
  { id: 'utmdigital-kl', week: [[], OFFICE_DAY, OFFICE_DAY, OFFICE_DAY, OFFICE_DAY, OFFICE_DAY, []], phone: '+60326154440', email: null, emergency24h: false },
  { id: 'menara-razak-library', week: [[], OFFICE_DAY, OFFICE_DAY, OFFICE_DAY, OFFICE_DAY, OFFICE_DAY, OFFICE_DAY], phone: '+60321805074', email: null, emergency24h: false },
]

export type OpenState =
  | { kind: 'open'; until: string }
  | { kind: 'closed'; opensDay: number; opensAt: string; sameDay: boolean }
  | { kind: 'emergency'; opensDay: number; opensAt: string }

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/** Weekday (0 = Sunday) and minutes since midnight in Kuala Lumpur. */
export function klClock(ms: number): { day: number; minutes: number } {
  const klMs = ms + 8 * 3_600_000
  const d = new Date(klMs)
  return { day: d.getUTCDay(), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() }
}

export function openState(office: OfficeHours, ms: number): OpenState {
  const { day, minutes } = klClock(ms)
  for (const [o, c] of office.week[day]) {
    if (minutes >= toMin(o) && minutes < toMin(c)) return { kind: 'open', until: c }
  }
  for (let i = 0; i < 8; i++) {
    const d = (day + i) % 7
    const next = office.week[d].find(([o]) => i > 0 || toMin(o) > minutes)
    if (next) {
      return office.emergency24h
        ? { kind: 'emergency', opensDay: d, opensAt: next[0] }
        : { kind: 'closed', opensDay: d, opensAt: next[0], sameDay: i === 0 }
    }
  }
  return { kind: 'closed', opensDay: day, opensAt: '00:00', sameDay: false }
}

/** "9:00" or "4:30" style, 12-hour without am/pm, matching the office notices. */
export function shortTime(hhmm: string): string {
  const h = Number(hhmm.slice(0, 2))
  const m = hhmm.slice(3, 5)
  const h12 = h > 12 ? h - 12 : h
  return `${h12}:${m}`
}
