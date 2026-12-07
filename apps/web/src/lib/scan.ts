// Author: Nahid Hasan Rayan (NHR)
'use client'
// On-device text recognition. The OCR runtime and language data are served from this site
// (public/ocr); the photo is drawn to a canvas in memory, read, and released. Nothing is uploaded.
//
// Phone photos of a pass sticker or passport page are often sideways (the phone is held upright,
// the document is landscape). The reader tries the photo as taken, then turned a quarter each way,
// then upside down, and keeps the strongest combined text, type and date result.
import { suggestExpiries, type Suggestion } from './ocrDates'
import { detectDocumentType, type DocumentDetection } from './documentDetection'

const MAX_SIDE = 1800
const MIN_SIDE = 1200

type Angle = 0 | 90 | 270 | 180
const ANGLES: Angle[] = [0, 90, 270, 180]

async function loadBitmap(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return await createImageBitmap(file)
  }
}

function draw(bitmap: ImageBitmap, angle: Angle): HTMLCanvasElement {
  const long = Math.max(bitmap.width, bitmap.height)
  const scale = long > MAX_SIDE ? MAX_SIDE / long : long < MIN_SIDE ? MIN_SIDE / long : 1
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)
  const turned = angle === 90 || angle === 270

  const canvas = document.createElement('canvas')
  canvas.width = turned ? height : width
  canvas.height = turned ? width : height

  const context = canvas.getContext('2d')
  if (!context) throw new Error('canvas unavailable')

  context.fillStyle = 'white'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.filter = 'grayscale(1) contrast(1.3)'
  context.translate(canvas.width / 2, canvas.height / 2)
  context.rotate((angle * Math.PI) / 180)
  context.drawImage(bitmap, -width / 2, -height / 2, width, height)
  return canvas
}

export interface ScanResult {
  text: string
  suggestions: Suggestion[]
  angle: Angle
  detection: DocumentDetection
  ocrConfidence: number
}

/** Read a document photo and return OCR text, likely type and expiry candidates. */
export async function scanDocument(
  file: Blob,
  today: string,
  onProgress?: (progress: number) => void,
): Promise<ScanResult> {
  let pass = 0
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('eng', 1, {
    workerPath: '/ocr/worker.min.js',
    corePath: '/ocr/core',
    langPath: '/ocr/lang',
    workerBlobURL: false,
    gzip: true,
    logger: (message: { status: string; progress: number }) => {
      if (message.status === 'recognizing text') {
        onProgress?.(Math.min(0.98, (pass + message.progress) / ANGLES.length + 0.02))
      }
    },
  })

  let bitmap: ImageBitmap | null = null
  let best: ScanResult = {
    text: '',
    suggestions: [],
    angle: 0,
    detection: detectDocumentType(''),
    ocrConfidence: 0,
  }
  let bestQuality = -1

  try {
    bitmap = await loadBitmap(file)

    for (const angle of ANGLES) {
      const canvas = draw(bitmap, angle)
      try {
        const { data } = await worker.recognize(canvas)
        const text = data.text ?? ''
        const suggestions = suggestExpiries(text, today)
        const detection = detectDocumentType(text)
        const ocrConfidence = Number(data.confidence ?? 0)

        const dateQuality = suggestions.reduce((score, suggestion) => {
          return score + (suggestion.reason === 'mrz' ? 30 : suggestion.reason === 'label' ? 20 : 5)
        }, 0)

        const quality =
          detection.score * 20 +
          dateQuality +
          Math.min(text.trim().length, 400) / 100 +
          ocrConfidence / 100

        if (quality > bestQuality) {
          bestQuality = quality
          best = { text, suggestions, angle, detection, ocrConfidence }
        }

        const strongDate = suggestions.some((suggestion) => suggestion.reason === 'mrz' || suggestion.reason === 'label')
        if (detection.confidence === 'high' && strongDate) break
      } finally {
        canvas.width = 0
        canvas.height = 0
      }

      pass += 1
    }
  } finally {
    await worker.terminate()
    bitmap?.close()
  }

  onProgress?.(1)
  return best
}

/** Text only, for callers that do their own date finding. */
export async function readDocumentText(file: Blob, onProgress?: (progress: number) => void): Promise<string> {
  return (await scanDocument(file, '0000-01-01', onProgress)).text
}