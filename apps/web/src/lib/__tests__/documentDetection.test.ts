// Author: Nahid Hasan Rayan (NHR)
import { describe, expect, it } from 'vitest'
import { detectDocumentType } from '../documentDetection'

describe('detectDocumentType', () => {
  it('recognises a passport from its MRZ document code', () => {
    const result = detectDocumentType('P<BGDRAYAN<<NAHID<HASAN<<<<<<<<<<<<<<<<<<<<<\nA12345678<0BGD0401017M3103152<<<<<<<<<<<<<<04')
    expect(result.type).toBe('passport')
    expect(result.confidence).toBe('high')
  })

  it('recognises a passport heading', () => {
    expect(detectDocumentType('REPUBLIC OF ... PASSPORT\nPASSPORT NO A12345678').type).toBe('passport')
  })

  it('recognises an English student pass', () => {
    const result = detectDocumentType('MALAYSIA STUDENT PASS\nVALID UNTIL 14/03/2027')
    expect(result.type).toBe('student_pass')
    expect(result.confidence).toBe('high')
  })

  it('recognises a Malay student pass', () => {
    expect(detectDocumentType('PAS PELAJAR\nTARIKH TAMAT 14/03/2027').type).toBe('student_pass')
  })

  it('does not classify EMGS alone as a student pass', () => {
    expect(detectDocumentType('EMGS 2027').type).toBeNull()
  })

  it('recognises an insurance certificate', () => {
    expect(detectDocumentType('CERTIFICATE OF INSURANCE\nPOLICY NUMBER ABC123\nINSURED PERSON').type).toBe('insurance')
  })

  it('recognises an i-Kad', () => {
    const result = detectDocumentType('MALAYSIA IMMIGRATION IDENTITY CARD\nI-KAD')
    expect(result.type).toBe('ikad')
    expect(result.confidence).toBe('high')
  })

  it('does not guess from generic immigration wording', () => {
    expect(detectDocumentType('JABATAN IMIGRESEN MALAYSIA').type).toBeNull()
  })

  it('returns unknown when document evidence conflicts', () => {
    expect(detectDocumentType('PASSPORT STUDENT PASS').type).toBeNull()
  })

  it('returns unknown for empty or unrelated text', () => {
    expect(detectDocumentType('').type).toBeNull()
    expect(detectDocumentType('UNIVERSITI TEKNOLOGI MALAYSIA').type).toBeNull()
  })
})