// Author: Nahid Hasan Rayan (NHR)
'use client'
// On-device text recognition. The OCR runtime and language data are served from this site
// (public/ocr); the photo is drawn to a canvas in memory, read, and released. Nothing is uploaded.
//
// Phone photos of a pass sticker or passport page are often sideways (the phone is held upright,
// the document is landscape). The reader tries the photo as taken, then turned a quarter each way,
// then upside down, and stops at the first turn where it finds an expiry date.
import { suggestExpiries, type Suggestion } from './ocrDates'

const MAX_SIDE = 1800
const MIN_SIDE = 1200

type Angle = 0 | 90 | 270 | 180
const ANGLES: Angle[] = [0, 90, 270, 180]

async function loadBitmap(file: Blob): Promise<ImageBitmap> {
  try {
    // Respect the camera's rotation flag so the picture is the right way up to begin with.
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return await createImageBitmap(file)
  }
}

function draw(bitmap: ImageBitmap, angle: Angle): HTMLCanvasElement {
  const long = Math.max(bitmap.width, bitmap.height)
  // Shrink huge camera photos and enlarge small ones: the reader works best around 1200 to 1800 px.
  const scale = long > MAX_SIDE ? MAX_SIDE / long : long < MIN_SIDE ? MIN_SIDE / long : 1
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const turned = angle === 90 || angle === 270
  const canvas = document.createElement('canvas')
  canvas.width = turned ? h : w
  canvas.height = turned ? w : h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas unavailable')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  // Greyscale with a little contrast helps the reader on glossy stickers (ignored where unsupported).
  ctx.filter = 'grayscale(1) contrast(1.3)'
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((angle * Math.PI) / 180)
  ctx.drawImage(bitmap, -w / 2, -h / 2, w, h)
  return canvas
}

export interface ScanResult { text: string; suggestions: Suggestion[]; angle: Angle }

/** Read a document photo on the device and return the expiry dates worth offering, best first. */
export async function scanDocument(file: Blob, today: string, onProgress?: (p: number) => void): Promise<ScanResult> {
  const bitmap = await loadBitmap(file)
  const { createWorker } = await import('tesseract.js')
  let pass = 0
  const worker = await createWorker('eng', 1, {
    workerPath: '/ocr/worker.min.js',
    corePath: '/ocr/core',
    langPath: '/ocr/lang',
    workerBlobURL: false,
    gzip: true,
    logger: (m: { status: string; progress: number }) => {
      // Progress runs across every turn tried, so the bar keeps moving.
      if (m.status === 'recognizing text') onProgress?.(Math.min(0.98, (pass + m.progress) / ANGLES.length + 0.02))
    },
  })
  let best: ScanResult = { text: '', suggestions: [], angle: 0 }
  try {
    for (const angle of ANGLES) {
      const canvas = draw(bitmap, angle)
      try {
        const { data } = await worker.recognize(canvas)
        const suggestions = suggestExpiries(data.text, today)
        if (suggestions.length > best.suggestions.length || (!best.text && data.text)) best = { text: data.text, suggestions, angle }
        if (suggestions.some((s) => s.reason !== 'future')) break
      } finally {
        canvas.width = 0
        canvas.height = 0
      }
      pass += 1
    }
  } finally {
    await worker.terminate()
    bitmap.close()
  }
  onProgress?.(1)
  return best
}

/** Text only, for callers that do their own date finding. */
export async function readDocumentText(file: Blob, onProgress?: (p: number) => void): Promise<string> {
  return (await scanDocument(file, '0000-01-01', onProgress)).text
}
