// Author: Nahid Hasan Rayan (NHR)
// Faculties at UTM Kuala Lumpur that Payung serves. A student's faculty follows from their
// programme, so the profile needs no new field: MJIIT for the five MJIIT programmes, FAI for the
// Faculty of Artificial Intelligence programmes (UTM codes from admission.utm.my).
//
// Each faculty has its own academic office, letters process and channel for concerns. Where a
// faculty publishes nothing (FAI letter processing time, FAI office hours), Payung says
// "ask the office" instead of guessing.

import { SOURCES } from './renewal'

export const FACULTIES = ['MJIIT', 'FAI'] as const
export type Faculty = (typeof FACULTIES)[number]

export const FACULTY_PROGRAMMES = {
  MJIIT: ['SECJH', 'SCSEH', 'SMJCH', 'SMJEH', 'SMJMH'],
  FAI: ['SAIAH', 'SRTIH'],
} as const satisfies Record<Faculty, readonly string[]>

export type ProgrammeCode = (typeof FACULTY_PROGRAMMES)[Faculty][number]

/** The faculty a programme belongs to. Unknown or missing programmes count as MJIIT, the first faculty Payung served. */
export function facultyOf(programme: string | null | undefined): Faculty {
  return programme && (FACULTY_PROGRAMMES.FAI as readonly string[]).includes(programme) ? 'FAI' : 'MJIIT'
}

export interface FacultyInfo {
  /** Short name shown in the app. */
  short: string
  web: string
  office: { id: 'mjiit-office' | 'fai-office'; email: string; phone: string; phoneLabel: string; location: string }
  /** Where letters (student status, attendance) are requested. */
  letters: { kind: 'form'; url: string } | { kind: 'email'; email: string }
  /** The faculty's channel for complaints, concerns and suggestions. */
  care: { name: string; email: string; form?: string; source: string }
}

export const FACULTY_INFO: Record<Faculty, FacultyInfo> = {
  MJIIT: {
    short: 'MJIIT',
    web: 'https://mjiit.utm.my/',
    office: { id: 'mjiit-office', email: 'mjiit@utm.my', phone: '+60322031517', phoneLabel: '+60 3-2203 1517', location: 'MJIIT Building, Level 2' },
    letters: { kind: 'form', url: SOURCES.letterForm },
    // From the official MJIIT Care poster (UTM MJIIT, Dec 2026): a dedicated email channel for
    // complaints, concerns and suggestions.
    care: { name: 'MJIIT Care', email: 'mjiitcare@utm.my', source: 'MJIIT Care, UTM MJIIT' },
  },
  FAI: {
    short: 'FAI',
    web: 'https://fai.utm.my/',
    office: { id: 'fai-office', email: 'fai-acad-ug@utm.my', phone: '+60348199080', phoneLabel: '+60 3-4819 9080', location: 'Level 7, Menara Razak (Razak Tower)' },
    letters: { kind: 'email', email: 'fai-acad-ug@utm.my' },
    // fai.utm.my/contact lists a Feedback & Enquiries form and fai@utm.my; it names no separate complaints channel.
    care: { name: 'FAI Feedback & Enquiries', email: 'fai@utm.my', form: 'https://fai.utm.my/contact/', source: 'fai.utm.my/contact' },
  },
}

/** Best effort: keep the account's faculty in step with the profile so staff see it on requests. */
export async function pushFaculty(programme: string): Promise<void> {
  try {
    await fetch('/api/v1/me', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ faculty: facultyOf(programme) }) })
  } catch { /* offline or signed out: the next save retries */ }
}

/** A ready-to-send email for faculties that take letter requests by email. */
export function letterMail(to: string, subject: string, fields: [string, string][]): string {
  const body = ['Dear Academic Office,', '', 'I would like to request the following letters. My details are below.', '',
    ...fields.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), '', 'Thank you.'].join('\n')
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
