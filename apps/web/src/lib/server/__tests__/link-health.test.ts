// Author: Nahid Hasan Rayan (NHR)
import { describe, it, expect, afterEach } from 'vitest'
import { assertFetchable, LinkCheckError, probeLink } from '../link-health'

describe('assertFetchable', () => {
  it('accepts allow-listed https urls', () => {
    expect(assertFetchable('https://mjiit.utm.my/undergraduate/').hostname).toBe('mjiit.utm.my')
    expect(assertFetchable('https://docs.google.com/a/b').hostname).toBe('docs.google.com')
  })
  it('rejects non-https', () => {
    expect(() => assertFetchable('http://mjiit.utm.my/')).toThrow(LinkCheckError)
  })
  it('rejects hosts outside the allow-list', () => {
    expect(() => assertFetchable('https://evil.example.com/')).toThrow(/allow-listed/)
  })
  it('rejects ip literals, custom ports, localhost and credentials', () => {
    expect(() => assertFetchable('https://127.0.0.1/')).toThrow(LinkCheckError)
    expect(() => assertFetchable('https://mjiit.utm.my:8443/')).toThrow(LinkCheckError)
    expect(() => assertFetchable('https://localhost/')).toThrow(LinkCheckError)
    expect(() => assertFetchable('https://user:pass@mjiit.utm.my/')).toThrow(LinkCheckError)
  })
})

describe('probeLink with a mocked fetch', () => {
  const realFetch = globalThis.fetch
  afterEach(() => { globalThis.fetch = realFetch })

  it('follows up to three redirects and re-checks every hop', async () => {
    const hops = ['https://mjiit.utm.my/a', 'https://www.utm.my/b', 'https://international.utm.my/c', 'https://docs.google.com/d']
    let call = 0
    globalThis.fetch = (async (input: URL | RequestInfo) => {
      const url = String(input instanceof URL ? input : (input as Request).url ?? input)
      if (call < hops.length - 1) {
        call++
        return new Response(null, { status: 302, headers: { location: hops[call]! } })
      }
      return new Response('ok', { status: 200, headers: { etag: '"v1"' } })
    }) as typeof fetch
    const out = await probeLink(hops[0]!, true)
    expect(out.ok).toBe(true)
    expect(out.finalUrl).toBe(hops.at(-1))
    expect(out.httpStatus).toBe(200)
    expect(out.contentHash).toBeTypeOf('string')
  })

  it('marks a chain that exceeds the hop limit', async () => {
    globalThis.fetch = (async () => new Response(null, { status: 301, headers: { location: 'https://mjiit.utm.my/loop' } })) as typeof fetch
    const out = await probeLink('https://mjiit.utm.my/start', false)
    expect(out.ok).toBe(false)
    expect(out.error).toBe('too many redirects')
  })

  it('reports an http error status', async () => {
    globalThis.fetch = (async () => new Response('gone', { status: 404 })) as typeof fetch
    const out = await probeLink('https://mjiit.utm.my/missing', false)
    expect(out.ok).toBe(false)
    expect(out.httpStatus).toBe(404)
  })

  it('re-checks redirect targets against the allow-list', async () => {
    globalThis.fetch = (async () => new Response(null, { status: 302, headers: { location: 'https://evil.example.com/x' } })) as typeof fetch
    const out = await probeLink('https://mjiit.utm.my/redir', false)
    expect(out.ok).toBe(false)
    expect(out.error).toMatch(/allow-listed/)
  })

  it('falls back to GET when HEAD fails at the transport level', async () => {
    const seen: string[] = []
    globalThis.fetch = (async (_input: URL | RequestInfo, init?: RequestInit) => {
      seen.push(init?.method ?? 'GET')
      if (init?.method === 'HEAD') throw new TypeError('network down')
      return new Response('ok', { status: 200 })
    }) as typeof fetch
    const out = await probeLink('https://mjiit.utm.my/x', false)
    expect(seen).toEqual(['HEAD', 'GET'])
    expect(out.ok).toBe(true)
  })

  it('times out rather than hanging', async () => {
    globalThis.fetch = (async (_input: URL | RequestInfo, init?: RequestInit) => {
      const signal = init?.signal
      if (signal) {
        await new Promise<never>((_, reject) => {
          const t = setTimeout(() => reject(new DOMException('aborted', 'AbortError')), 60_000)
          signal.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('aborted', 'AbortError')) }, { once: true })
        }).catch((e) => { throw e })
      }
      return new Response('never')
    }) as typeof fetch
    const started = Date.now()
    const out = await probeLink('https://mjiit.utm.my/slow', false)
    expect(out.ok).toBe(false)
    expect(Date.now() - started).toBeLessThan(20_000)
  }, 30_000)
})
