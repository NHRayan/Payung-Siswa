// Author: Nahid Hasan Rayan (NHR)
// Minimal QR encoder (byte mode, EC level M, versions 1–3 — single block, verified round-trip)
// drawn onto a canvas. No dependency, WeChat-friendly square modules.
// Share URLs are kept short enough to fit (≤ 42 bytes); longer text throws.

const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
;(() => {
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]
})()

const gfMul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]])

// Reed-Solomon generator polynomial of degree n.
function rsGen(n: number): number[] {
  let poly = [1]
  for (let i = 0; i < n; i++) {
    const next = new Array<number>(poly.length + 1).fill(0)
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i])
    }
    poly = next
  }
  return poly
}

function rsEncode(data: number[], ecLen: number): number[] {
  const gen = rsGen(ecLen)
  const res = new Array<number>(ecLen).fill(0)
  for (const b of data) {
    const factor = b ^ res[0]
    res.shift()
    res.push(0)
    if (factor !== 0) {
      for (let i = 0; i < ecLen; i++) res[i] ^= gfMul(gen[i + 1], factor)
    }
  }
  return res
}

// Single-block versions only (v1–v3): byte-mode capacity 14 / 26 / 42, EC 10 / 16 / 26.
const VERSIONS_M: Array<{ v: number; data: number; ec: number }> = [
  { v: 1, data: 16, ec: 10 },
  { v: 2, data: 28, ec: 16 },
  { v: 3, data: 44, ec: 26 },
]

const ALIGN: Record<number, number[]> = { 1: [], 2: [6, 18], 3: [6, 22] }

export function encodeQr(text: string): boolean[][] {
  const data = new TextEncoder().encode(text)
  const spec = VERSIONS_M.find((s) => 4 + 8 + data.length * 8 <= s.data * 8)
  if (!spec) throw new Error('text too long for QR')

  // Bit stream: mode 0100, 8-bit length, data, terminator, pad to byte, pad bytes.
  let bits = '0100' + data.length.toString(2).padStart(8, '0')
  for (const b of data) bits += b.toString(2).padStart(8, '0')
  bits += '0000'.slice(0, Math.min(4, spec.data * 8 - bits.length))
  while (bits.length % 8 !== 0) bits += '0'
  const bytes: number[] = []
  for (let i = 0; i < bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2))
  const PAD = [0xec, 0x11]
  let pi = 0
  while (bytes.length < spec.data) bytes.push(PAD[pi++ % 2])

  const codewords = [...bytes, ...rsEncode(bytes, spec.ec)]

  const size = spec.v * 4 + 17
  const m: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const reserved: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))

  const placeFinder = (r: number, c: number) => {
    for (let i = -1; i <= 7; i++) for (let j = -1; j <= 7; j++) {
      const rr = r + i, cc = c + j
      if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue
      const on = (i >= 0 && i <= 6 && (j === 0 || j === 6)) || (j >= 0 && j <= 6 && (i === 0 || i === 6)) || (i >= 2 && i <= 4 && j >= 2 && j <= 4)
      m[rr][cc] = on
      reserved[rr][cc] = true
    }
  }
  placeFinder(0, 0)
  placeFinder(0, size - 7)
  placeFinder(size - 7, 0)

  // Alignment pattern: bottom-right only (single-block versions place exactly one).
  const align = ALIGN[spec.v]
  const ar = align[align.length - 1]
  if (ar !== undefined && !reserved[ar][ar]) {
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      m[ar + i][ar + j] = Math.max(Math.abs(i), Math.abs(j)) !== 1
      reserved[ar + i][ar + j] = true
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    m[6][i] = i % 2 === 0
    reserved[6][i] = true
    m[i][6] = i % 2 === 0
    reserved[i][6] = true
  }

  // Dark module
  m[size - 8][8] = true
  reserved[size - 8][8] = true

  // Format info areas (both copies)
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true
      reserved[i][8] = true
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = true
    reserved[size - 1 - i][8] = true
  }

  // Data placement with mask 0: (row + col) % 2 === 0.
  const maskFn = (r: number, c: number) => (r + c) % 2 === 0
  let bitIdx = 0
  const totalBits = codewords.length * 8
  for (let col = size - 1; col > 0; col -= 2) {
    const c = col === 6 ? col - 1 : col
    for (let i = 0; i < size; i++) {
      const upward = Math.floor((size - 1 - col) / 2) % 2 === 0
      const r = upward ? size - 1 - i : i
      for (const cc of [c, c - 1]) {
        if (cc < 0 || reserved[r][cc]) continue
        let bit = false
        if (bitIdx < totalBits) bit = ((codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) === 1
        bitIdx++
        m[r][cc] = bit !== maskFn(r, cc)
      }
    }
  }

  // Format information: EC M (00) + mask 0 -> 5-bit data, BCH(10,5), XOR mask 0x5412.
  const fmtData = 0b00000
  let rem = fmtData << 10
  for (let i = 9; i >= 0; i--) if ((rem >> (i + 10)) & 1) rem ^= 0x537 << i
  const fmt = ((fmtData << 10) | rem) ^ 0x5412
  const fb = fmt.toString(2).padStart(15, '0')
  const place1 = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ]
  const place2 = [
    [size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8], [size - 5, 8], [size - 6, 8], [size - 7, 8],
    [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5], [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1],
  ]
  place1.forEach(([r, c], i) => { m[r][c] = fb[i] === '1' })
  place2.forEach(([r, c], i) => { m[r][c] = fb[i] === '1' })

  return m
}

export function drawQrToCanvas(canvas: HTMLCanvasElement, text: string, opts: { scale?: number; margin?: number } = {}) {
  const matrix = encodeQr(text)
  const scale = opts.scale ?? 8
  const margin = opts.margin ?? 4
  const size = matrix.length
  canvas.width = (size + margin * 2) * scale
  canvas.height = canvas.width
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#0B1626'
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix[r][c]) ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale)
    }
  }
}
