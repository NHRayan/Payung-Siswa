// Author: Nahid Hasan Rayan (NHR)
// .ics generated client-side: all-day event, 7-day and 1-day alarms, stable UID, disclaimer in the description.

import { longDate } from './format'

const SUMMARY: Record<string, string> = {
  en: 'Apply by: student pass renewal',
  ms: 'Mohon sebelum: pembaharuan pas pelajar',
  'zh-Hans': '申请截止：学生准证续签',
  ar: 'قدّم قبل: تجديد تصريح الطالب',
}

const DISCLAIMER: Record<string, string> = {
  en: 'Payung reminder. Planning aid, not official advice.',
  ms: 'Peringatan Payung. Alat bantu perancangan, bukan nasihat rasmi.',
  'zh-Hans': 'Payung 提醒。规划辅助工具，非官方建议。',
  ar: 'تذكير Payung. أداة تخطيط، ليست مشورة رسمية.',
}

function stableUid(type: string, expiry: string): string {
  let h = 0
  const s = `payung-${type}-${expiry}`
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return `payung-${Math.abs(h).toString(36)}@payung.student`
}

function nextDay(dateStr: string, offset: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + offset))
  return t.toISOString().slice(0, 10).replace(/-/g, '')
}

export function buildIcs(opts: { type: string; expiry: string; applyBy: string; locale: string }): string {
  const uid = stableUid(opts.type, opts.expiry)
  const dt = opts.applyBy.replace(/-/g, '')
  const summary = SUMMARY[opts.locale] ?? SUMMARY.en
  const description = `${DISCLAIMER[opts.locale] ?? DISCLAIMER.en} Expires ${longDate(opts.expiry, 'en')}.`
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Payung Siswa//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nextDay(opts.expiry, -400)}`,
    `DTSTART;VALUE=DATE:${dt}`,
    `DTEND;VALUE=DATE:${nextDay(opts.applyBy, 1)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    'BEGIN:VALARM',
    'TRIGGER:-P7D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${summary}`,
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${summary}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.join('\r\n')
}

export function downloadIcs(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')

/** Several all-day events in one file, each with a reminder the day before. */
export function buildEventsIcs(events: { date: string; title: string; key: string }[], description: string): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Payung Siswa//EN', 'CALSCALE:GREGORIAN']
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${stableUid(e.key, e.date)}`,
      `DTSTAMP:${nextDay(e.date, -400)}T000000Z`,
      `DTSTART;VALUE=DATE:${e.date.replace(/-/g, '')}`,
      `DTEND;VALUE=DATE:${nextDay(e.date, 1)}`,
      `SUMMARY:${icsText(e.title)}`,
      `DESCRIPTION:${icsText(description)}`,
      'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(e.title)}`, 'END:VALARM',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}
