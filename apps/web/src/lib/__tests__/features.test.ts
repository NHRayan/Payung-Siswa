// Author: Nahid Hasan Rayan (NHR)
import { describe, expect, it } from 'vitest'
import { FEATURES } from '../features'
import { GUIDE } from '../nhr/guide'
import en from '../../../messages/en.json'

describe('office visits switched off', () => {
  it('is off until an office agrees to take bookings', () => {
    expect(FEATURES.officeVisits).toBe(false)
  })
  it('Ask NHR no longer offers booking a UTM International visit', () => {
    const requests = GUIDE.find((g) => g.id === 'app-requests')!
    expect(requests.text).not.toMatch(/visit UTM International \(15 minutes/)
    expect(requests.text).toMatch(/walk in during counter hours/)
  })
  it('marketing and onboarding copy promise no bookable visits', () => {
    const copy = JSON.stringify([en.site.weather.c03, en.site.how.done.body, en.home4.roof.offices.body, en.home3.features.offices.body, en.onboard.panel.b3body, en.palette.items.newRequest.hint])
    expect(copy).not.toMatch(/book/i)
  })
})
