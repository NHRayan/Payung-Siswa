// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect } from 'vitest'
import { pageKey } from '../usage'

describe('anonymous page keys', () => {
  it('drops the locale and anything that identifies a record', () => {
    expect(pageKey('/en')).toBe('/')
    expect(pageKey('/ms/academic/forms')).toBe('/academic/forms')
    expect(pageKey('/zh-Hans/requests/PS-K7M4Q8')).toBe('/requests/:ref')
    expect(pageKey('/ar/staff/cases/7d1f6c2e-1234-4abc-8def-0123456789ab')).toBe('/staff/cases/:id')
    expect(pageKey('/en/documents/scan')).toBe('/documents/scan')
  })
})
