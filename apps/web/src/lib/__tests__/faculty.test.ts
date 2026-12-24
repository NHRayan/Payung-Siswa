// Author: Nahid Hasan Rayan (NHR)
import { describe, expect, it } from 'vitest'
import { FACULTIES, FACULTY_INFO, FACULTY_PROGRAMMES, facultyOf } from '../faculty'
import { PROGRAMME_CODES } from '../repo'
import { ACADEMIC, ACADEMIC_QUICK, ALL_ACADEMIC_LINKS, OFFICES, forFaculty } from '../campus'
import { overlay } from '../messageOverlay'
import { composeConcern } from '../concern'
import { letterMail } from '../faculty'
import en from '../../../messages/en.json'

describe('faculties', () => {
  it('every programme belongs to exactly one faculty', () => {
    const all = FACULTIES.flatMap((f) => [...FACULTY_PROGRAMMES[f]])
    expect(new Set(all).size).toBe(all.length)
    expect([...PROGRAMME_CODES].sort()).toEqual([...all].sort())
  })
  it('reads the faculty from the programme', () => {
    expect(facultyOf('SAIAH')).toBe('FAI')
    expect(facultyOf('SRTIH')).toBe('FAI')
    expect(facultyOf('SCSEH')).toBe('MJIIT')
    expect(facultyOf(undefined)).toBe('MJIIT')
  })
  it('has a care channel, an office and a letters route for each faculty', () => {
    expect(FACULTY_INFO.MJIIT.care.email).toBe('mjiitcare@utm.my')
    expect(FACULTY_INFO.FAI.letters).toEqual({ kind: 'email', email: 'fai-acad-ug@utm.my' })
    expect(FACULTY_INFO.MJIIT.letters.kind).toBe('form')
    for (const f of FACULTIES) expect(OFFICES.some((o) => o.id === FACULTY_INFO[f].office.id && o.faculty === f)).toBe(true)
  })
  it('names every programme in the messages', () => {
    for (const code of PROGRAMME_CODES) expect((en.onboard.programmes as Record<string, string>)[code]).toBeTruthy()
  })
})

describe('academic links by faculty', () => {
  const keysFor = (f: 'MJIIT' | 'FAI') => ALL_ACADEMIC_LINKS.filter(forFaculty(f)).map((l) => l.key)
  it('keeps MJIIT-only links away from FAI students and the other way round', () => {
    expect(keysFor('FAI')).not.toContain('timetable')
    expect(keysFor('FAI')).toContain('faiHandbookAI')
    expect(keysFor('MJIIT')).not.toContain('faiHandbookAI')
    expect(keysFor('MJIIT')).toContain('timetable')
  })
  it('shares UTM-wide links with both', () => {
    for (const k of ['calendar', 'register', 'letter', 'allForms']) {
      expect(keysFor('FAI')).toContain(k)
      expect(keysFor('MJIIT')).toContain(k)
    }
  })
  it('quick tiles and labels exist for every faculty', () => {
    const labels = en.academic.links as Record<string, { title: string; sub: string }>
    for (const f of FACULTIES) for (const k of ACADEMIC_QUICK[f]) expect(keysFor(f)).toContain(k)
    for (const l of ACADEMIC.flatMap((s) => s.links)) expect(labels[l.key]?.title, l.key).toBeTruthy()
  })
})

describe('faculty wording overlay', () => {
  const merged = overlay(en as never, (en as { facultyOverlay: { FAI: Record<string, unknown> } }).facultyOverlay.FAI) as typeof en
  it('replaces MJIIT office wording for FAI students and keeps everything else', () => {
    expect(merged.journey.steps.letters.who).toContain('FAI')
    expect(merged.journey.steps.letters.title).toBe(en.journey.steps.letters.title)
    expect(merged.letter.openForm).toContain('FAI')
    expect(merged.letter.back).toBe(en.letter.back)
    expect(merged.journey.steps.letters.todo).toHaveLength(en.journey.steps.letters.todo.length)
  })
  it('leaves no MJIIT in the strings it overrides', () => {
    const strings = JSON.stringify((en as { facultyOverlay: { FAI: unknown } }).facultyOverlay.FAI)
    expect(strings).not.toMatch(/MJIIT/)
  })
})

describe('concern email', () => {
  const d = { kind: 'complaint' as const, area: 'facilities' as const, title: 'Aircon broken in lab 3.12', where: 'Lab 3.12', when: '2026-12-20', what: 'The air conditioning has been off for a week during classes.', outcome: 'Please repair it.', identify: true }
  const me = { name: 'Test Student', matric: 'A24MJ0001', programme: 'SCSEH', faculty: 'MJIIT' }
  it('writes a clear email to the faculty channel', () => {
    const m = composeConcern(d, { kind: 'Complaint', area: 'Facilities and maintenance', care: 'MJIIT Care' }, me)
    expect(m.subject).toBe('[MJIIT Care] Complaint: Aircon broken in lab 3.12')
    expect(m.body).toContain('Where: Lab 3.12')
    expect(m.body).toContain('What would help:\nPlease repair it.')
    expect(m.body).toContain('Matric: A24MJ0001')
    expect(m.body).not.toMatch(/\n{3,}/)
  })
  it('leaves out identity and empty fields when asked', () => {
    const m = composeConcern({ ...d, identify: false, where: '', when: '', outcome: '' }, { kind: 'Suggestion', area: 'Other', care: 'FAI Feedback & Enquiries' }, me)
    expect(m.body).not.toContain('A24MJ0001')
    expect(m.body).not.toContain('Where:')
    expect(m.body).not.toContain('What would help')
  })
})

describe('letter email for FAI', () => {
  it('builds a mailto with every filled field', () => {
    const href = letterMail('fai-acad-ug@utm.my', 'Verification letters: Student status', [['Name', 'Test'], ['Phone', ''], ['Matric', 'A24AI0001']])
    expect(href.startsWith('mailto:fai-acad-ug@utm.my?subject=Verification%20letters')).toBe(true)
    const body = decodeURIComponent(href.split('body=')[1]!)
    expect(body).toContain('Matric: A24AI0001')
    expect(body).not.toContain('Phone:')
  })
})
