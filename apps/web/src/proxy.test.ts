// Author: Nahid Hasan Rayan (NHR)
// The CSP only trusts scripts carrying the request's nonce, so pages must render per request and the
// nonce the page is rendered with must be the one the browser is told to trust.
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('next-intl/middleware', () => ({ default: () => () => null }))
const { proxy } = await import('./proxy')

const nonceOf = (csp: string | null) => /'nonce-([^']+)'/.exec(csp ?? '')?.[1]

describe('CSP nonce', () => {
  it('uses one nonce for the rendered page and the response header on the staff workspace', () => {
    const res = proxy(new NextRequest('https://payung.test/staff'))
    const sent = nonceOf(res!.headers.get('content-security-policy'))
    const rendered = nonceOf(res!.headers.get('x-middleware-request-content-security-policy'))
    expect(sent).toBeTruthy()
    expect(rendered).toBe(sent)
    expect(res!.headers.get('x-middleware-request-x-nonce')).toBe(sent)
  })
  it('never prebuilds pages, which would carry no nonce', () => {
    for (const f of ['src/app/layout.tsx', 'src/app/staff/layout.tsx']) {
      expect(readFileSync(f, 'utf8')).toMatch(/^export const dynamic = 'force-dynamic'$/m)
    }
  })
})
