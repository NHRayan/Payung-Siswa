// Author: Nahid Hasan Rayan (NHR)
// The renewal roadmap summary email. Dates are recomputed from the expiry with the same
// engine the app uses, so the email and the screen can never disagree.
// Email clients ignore stylesheets, so this file carries literal colours mirroring the tokens.
import { renewalDates } from '@payung/engine'
import { dayLabel } from '@/lib/format'

export interface RoadmapSummaryInput {
  expiry: string
  name?: string | null
  locale: string
  siteUrl: string
  unsubscribeUrl: string | null
}

const C = {
  night: '#0B0D12', canopy: '#15171F', jade: '#C2490D', rain: '#FF9A4D', mist: '#FFF0E3',
  paper: '#F6F5F0', ink: '#1B2826', muted: '#65736F', line: '#E4E7E1', warnBg: '#FBF0D8', warnFg: '#7A4E0D',
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const PREPARE = [
  'Copies of every passport page',
  'Two passport photos, white background, dark clothes',
  'Student verification letter and attendance letter from the MJIIT Academic Office',
  'Course registration slip and latest results from MyUTM',
  'RM30 admin fee receipt from payhub.utm.my',
]

export function renderRoadmapSummary(input: RoadmapSummaryInput): { subject: string; text: string; html: string } {
  // The summary is written in English for now; localized copies follow with the locale sweep.
  const loc = 'en'
  const d = renewalDates(input.expiry)
  const day = (s: string, year = false) => dayLabel(s, loc, { year })
  const name = input.name?.trim() ? esc(input.name.trim()) : null
  const roadmapUrl = `${input.siteUrl}/${input.locale}/roadmap`
  const settingsUrl = `${input.siteUrl}/${input.locale}/me/settings`
  const subject = `Your student pass renewal plan: start ${day(d.start)}`

  const rows: [string, string, boolean][] = [
    [day(d.start), 'Start your renewal', false],
    [day(d.target), 'Submit at UTM International', false],
    [day(d.lastDay), 'Last day without a RM154 fine', true],
    [day(d.expiry, true), 'Student pass expires', false],
  ]

  const text = [
    `${name ? `Hi ${input.name!.trim()}, h` : 'H'}ere is your renewal plan.`,
    `Your student pass expires on ${day(d.expiry, true)}. Start on ${day(d.start)} and you will have plenty of time.`,
    '',
    'Key dates',
    ...rows.map(([date, label]) => `- ${date}: ${label}`),
    '',
    'What to prepare',
    ...PREPARE.map((p) => `- ${p}`),
    '',
    `Costs: RM30 UTM admin fee now. The EMGS visa fee comes on an invoice by email later. Submitting after ${day(d.lastDay)} adds a RM154 Special Pass.`,
    'Where: UTM International, UTMKL Services counter, Menara Razak, Level 2. Mon to Thu 9:00 to 12:45 and 2:00 to 4:30. Fri 9:00 to 12:15 and 2:45 to 4:30.',
    '',
    `Open my roadmap: ${roadmapUrl}`,
    `We will remind you on ${day(d.reminder)}. Change reminders any time in Settings: ${settingsUrl}`,
    '',
    'Payung Siswa is a planning aid, not an official UTM service. Always follow instructions from UTM International.',
    input.unsubscribeUrl ? `Unsubscribe from reminders: ${input.unsubscribeUrl}` : '',
  ].join('\n')

  const font = "font-family:Geist,-apple-system,'Segoe UI',Roboto,Arial,sans-serif"
  const serif = "font-family:'Instrument Serif',Georgia,'Times New Roman',serif;font-weight:400"
  const dateRows = rows.map(([date, label, warn]) => `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid ${C.line};${serif};font-size:22px;color:${C.ink};white-space:nowrap;width:42%">${date}</td>
        <td style="padding:12px 0;border-bottom:1px solid ${C.line};font-size:15px;color:${warn ? C.warnFg : C.ink}">${label}</td>
      </tr>`).join('')

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${C.paper};${font};color:${C.ink}">
  <div style="display:none;max-height:0;overflow:hidden">Start ${day(d.start)}, submit by ${day(d.target)}, last day without a fine ${day(d.lastDay)}.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper}">
    <tr><td align="center" style="padding:24px 12px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border:1px solid ${C.line};border-radius:20px;overflow:hidden">
        <tr><td style="background:${C.night};padding:24px 28px">
          <span style="${font};font-size:17px;font-weight:600;color:#FFFFFF">Payung Siswa</span>
          <div style="${serif};font-size:32px;line-height:1.15;color:#FFFFFF;margin-top:18px">${name ? `Hi ${name}, here` : 'Here'} is your <em style="color:${C.rain}">renewal plan</em></div>
        </td></tr>
        <tr><td style="padding:24px 28px 8px">
          <p style="margin:0 0 18px;font-size:16px;line-height:1.55">Your student pass expires on <strong>${day(d.expiry, true)}</strong>. Start on <strong style="color:${C.jade}">${day(d.start)}</strong> and you will have plenty of time.</p>
          <p style="margin:0 0 4px;font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${C.muted}">Key dates</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${dateRows}
          </table>
        </td></tr>
        <tr><td style="padding:16px 28px 8px">
          <p style="margin:0 0 8px;font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${C.muted}">What to prepare</p>
          <ul style="margin:0;padding-left:18px;font-size:15px;line-height:1.7">${PREPARE.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        </td></tr>
        <tr><td style="padding:16px 28px">
          <p style="margin:0 0 10px;font-size:15px;line-height:1.55"><strong>Costs:</strong> RM30 UTM admin fee now. The EMGS visa fee comes on an invoice by email later. Submitting after ${day(d.lastDay)} adds a RM154 Special Pass.</p>
          <p style="margin:0;font-size:15px;line-height:1.55"><strong>Where:</strong> UTM International, UTMKL Services counter, Menara Razak, Level 2. Mon to Thu 9:00 to 12:45 and 2:00 to 4:30. Fri 9:00 to 12:15 and 2:45 to 4:30.</p>
        </td></tr>
        <tr><td style="padding:8px 28px 28px">
          <a href="${esc(roadmapUrl)}" style="display:inline-block;background:${C.canopy};color:#FFFFFF;text-decoration:none;font-weight:600;font-size:16px;padding:14px 22px;border-radius:12px">Open my roadmap</a>
          <p style="margin:16px 0 0;font-size:14px;color:${C.muted}">We will remind you on ${day(d.reminder)}. Change reminders any time in <a href="${esc(settingsUrl)}" style="color:${C.canopy}">Settings</a>.</p>
        </td></tr>
        <tr><td style="background:${C.mist};padding:18px 28px;font-size:12px;line-height:1.6;color:${C.muted}">
          Payung Siswa is a planning aid, not an official UTM service. Always follow instructions from UTM International.<br>
          <a href="${esc(settingsUrl)}" style="color:${C.canopy}">Email settings</a>${input.unsubscribeUrl ? ` · <a href="${esc(input.unsubscribeUrl)}" style="color:${C.canopy}">Unsubscribe from reminders</a>` : ''}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`

  return { subject, text, html }
}
