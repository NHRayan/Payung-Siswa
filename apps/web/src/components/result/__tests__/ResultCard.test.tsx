// Author: Nahid Hasan Rayan (NHR)
// Component tests for the ResultCard's states, rendered through the engine with the seed ruleset.
// Test dates chosen against the seed windows: FW0 50+, FW1 35–49, FW2 14–28, FW3 0–14,
// with 14 days hitting the seeded C4 overlap (both FW2 and FW3 match) and 29–34 the C3 gap.
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render, screen, cleanup } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { checkObligation } from '@payung/engine'
import { SEED_RULESET } from '@payung/contract/seed'
import type { CheckResult } from '@payung/contract'
import { ResultCard } from '../ResultCard'
import { ToastProvider } from '@/components/Toast'
import { NhrProvider } from '@/components/NhrSheet'

// next-intl pulls in next/navigation, which only exists inside the Next runtime. Stub the
// navigation primitives so components render in jsdom.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: () => {}, replace: () => {}, back: () => {} }),
  usePathname: () => '/en/check',
  useParams: () => ({ locale: 'en' }),
  redirect: () => {},
}))
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: () => {}, replace: () => {}, back: () => {} }),
  usePathname: () => '/en/check',
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
  redirect: () => {},
}))

const en = JSON.parse(readFileSync(join(__dirname, '../../../../messages/en.json'), 'utf8'))

function run(type: 'student_pass' | 'passport', expiry: string, today = '2026-12-02'): CheckResult {
  return checkObligation({ type, expiry, today }, SEED_RULESET)
}

function renderCard(result: CheckResult) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={en}>
        <ToastProvider>
          <NhrProvider>
            <ResultCard result={result} ruleSet={SEED_RULESET} />
          </NhrProvider>
        </ToastProvider>
      </NextIntlClientProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  cleanup()
  window.localStorage.clear()
})

describe('ResultCard states', () => {
  it('shows the apply-by date on the highlight swipe for a healthy pass', () => {
    // d=103: no fine window applies (FW0 50+), applyBy still in the future.
    const result = run('student_pass', '2027-03-15')
    expect(result.applyBy).toBe('2027-01-24')
    renderCard(result)
    expect(screen.getByText('APPLY BY')).toBeTruthy()
    expect(screen.getAllByText(/24 Jan 2027/).length).toBeGreaterThan(0)
  })

  it('shows the RM50 band row for 40 days before expiry', () => {
    const result = run('student_pass', '2027-01-11') // d=40 -> FW1
    expect(result.band).toBe('w5_7')
    renderCard(result)
    expect(screen.getByText(/RM50 fine now/)).toBeTruthy()
  })

  it('shows the w0_2 band with compound and total line at 7 days before expiry', () => {
    const result = run('student_pass', '2026-12-09') // d=7 -> FW3 only (overlap is at exactly 14)
    expect(result.band).toBe('w0_2')
    renderCard(result)
    expect(screen.getByText(/RM150 \+ compound RM1,020–1,100/)).toBeTruthy()
  })

  it('switches to the hatched needs-verification panel in the gap (29–34 days)', () => {
    const result = run('student_pass', '2027-01-01') // d=30 -> GAP (C3)
    expect(result.status).toBe('needs_verification')
    renderCard(result)
    expect(screen.getByText("We can't tell which fine applies today")).toBeTruthy()
    expect(screen.queryByText(/fine now/)).toBeNull()
  })

  it('shows the needs-verification panel for the overlap at exactly 14 days (C4)', () => {
    const result = run('student_pass', '2026-12-16') // d=14 -> both FW2 and FW3 match
    expect(result.band).toBe('overlap')
    renderCard(result)
    expect(screen.getByText("We can't tell which fine applies today")).toBeTruthy()
  })

  it('expired pass shows contact-the-office as the primary action', () => {
    const result = run('student_pass', '2026-11-01') // d=-31
    expect(result.band).toBe('expired')
    renderCard(result)
    expect(screen.getByText('Contact the office')).toBeTruthy()
  })

  it('passport results render the months-remaining line, not fine bands', () => {
    const result = run('passport', '2029-06-01')
    expect(result.monthsRemaining).toBeGreaterThan(18)
    renderCard(result)
    expect(screen.getByText(/months of validity/)).toBeTruthy()
    expect(screen.queryByText(/fine now/)).toBeNull()
  })

  it('always carries the disclaimer and rules version footer', () => {
    renderCard(run('student_pass', '2027-03-15'))
    expect(screen.getByText(/Rules v1 · checked/)).toBeTruthy()
    expect(screen.getByText(/Planning aid, not official advice/)).toBeTruthy()
  })

  it('missed-window mode (applyBy passed, d <= 49) shows the no-fine-date-passed kicker', () => {
    // d=49, applyBy = 2026-12-01 which has passed.
    const result = run('student_pass', '2027-01-20')
    expect(result.applyBy).toBeNull()
    renderCard(result)
    expect(screen.getByText('NO-FINE DATE HAS PASSED')).toBeTruthy()
  })
})
