// Author: Nahid Hasan Rayan (NHR)
// Round-trip test: decode our own QR matrix with a mirror decoder (same placement order, mask 0, EC M).
// A QR a phone cannot scan is worse than none, so this is a hard gate.
import { describe, it, expect } from 'vitest'
import { encodeQr } from '../qr'

// Single-block versions (v1–v3), matching the encoder.
const VERSIONS_M: Array<{ v: number; data: number; ec: number }> = [
  { v: 1, data: 16, ec: 10 },
  { v: 2, data: 28, ec: 16 },
  { v: 3, data: 44, ec: 26 },
]

function decode(m: boolean[][]): string {
  const size = m.length
  const v = (size - 17) / 4
  const spec = VERSIONS_M.find((s) => s.v === v)
  if (!spec) throw new Error('version out of range')
  const maskFn = (r: number, c: number) => (r + c) % 2 === 0

  const reserved: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const mark = (r: number, c: number) => {
    if (r >= 0 && c >= 0 && r < size && c < size) reserved[r][c] = true
  }
  const markFinder = (r: number, c: number) => {
    for (let i = -1; i <= 7; i++) for (let j = -1; j <= 7; j++) mark(r + i, c + j)
  }
  markFinder(0, 0)
  markFinder(0, size - 7)
  markFinder(size - 7, 0)
  const ALIGN: Record<number, number[]> = { 1: [], 2: [6, 18], 3: [6, 22] }
  const ar = ALIGN[v][ALIGN[v].length - 1]
  if (ar !== undefined) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) mark(ar + i, ar + j)
  for (let i = 8; i < size - 8; i++) {
    mark(6, i)
    mark(i, 6)
  }
  mark(size - 8, 8)
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      mark(8, i)
      mark(i, 8)
    }
  }
  for (let i = 0; i < 8; i++) {
    mark(8, size - 1 - i)
    mark(size - 1 - i, 8)
  }

  // Read bits in the same zig-zag order the encoder used, un-masking as we go.
  const bits: number[] = []
  for (let col = size - 1; col > 0; col -= 2) {
    const c = col === 6 ? col - 1 : col
    for (let i = 0; i < size; i++) {
      const upward = Math.floor((size - 1 - col) / 2) % 2 === 0
      const r = upward ? size - 1 - i : i
      for (const cc of [c, c - 1]) {
        if (cc < 0 || reserved[r][cc]) continue
        bits.push(m[r][cc] !== maskFn(r, cc) ? 1 : 0)
      }
    }
  }

  const bytes: number[] = []
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    let b = 0
    for (let k = 0; k < 8; k++) b = (b << 1) | bits[i + k]
    bytes.push(b)
  }

  // Single block: data codewords first, then EC.
  const dataBytes = bytes.slice(0, spec.data)
  const bitStr = dataBytes.map((b) => b.toString(2).padStart(8, '0')).join('')
  if (bitStr.slice(0, 4) !== '0100') throw new Error(`bad mode header: ${bitStr.slice(0, 4)}`)
  const len = parseInt(bitStr.slice(4, 12), 2)
  let out = ''
  for (let i = 0; i < len; i++) out += String.fromCharCode(parseInt(bitStr.slice(12 + i * 8, 20 + i * 8), 2))
  return out
}

describe('QR encoder round-trip (EC level M, mask 0, v1–v3)', () => {
  it('encodes and decodes a short share URL', () => {
    const url = 'payung.student/c?sp&2027-01-24'
    const m = encodeQr(url)
    expect(decode(m)).toBe(url)
  })

  it('round-trips short text', () => {
    const m = encodeQr('HELLO')
    expect(decode(m)).toBe('HELLO')
  })

  it('picks v3 for 42-byte payloads and round-trips', () => {
    const text = 'A'.repeat(42)
    const m = encodeQr(text)
    expect(m.length).toBe(29) // v3 = 29x29
    expect(decode(m)).toBe(text)
  })

  it('has valid finder patterns, timing row, and the dark module', () => {
    const m = encodeQr('HELLO')
    const size = m.length
    expect(m[0][0]).toBe(true)
    expect(m[0][6]).toBe(true)
    expect(m[3][3]).toBe(true)
    expect(m[size - 8][8]).toBe(true)
    expect(m[6][8]).toBe(true)
    expect(m[6][9]).toBe(false)
  })

  it('throws for payloads beyond v3 capacity', () => {
    expect(() => encodeQr('x'.repeat(60))).toThrow()
  })
})
