#!/usr/bin/env node
// Author: Nahid Hasan Rayan (NHR)
// Copies the on-device OCR runtime into public/ocr so the scanner never loads code or
// language data from a third-party host. Runs before dev and build; the output is not committed.
import { copyFileSync, mkdirSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const out = join(root, 'public', 'ocr')

const tesseractDir = dirname(require.resolve('tesseract.js/package.json'))
const coreDir = dirname(createRequire(join(tesseractDir, 'package.json')).resolve('tesseract.js-core/package.json'))
const langDir = dirname(require.resolve('@tesseract.js-data/eng/package.json'))

const files = [
  [join(tesseractDir, 'dist', 'worker.min.js'), join(out, 'worker.min.js')],
  ...['tesseract-core-lstm', 'tesseract-core-simd-lstm', 'tesseract-core-relaxedsimd-lstm'].map((n) => [join(coreDir, `${n}.wasm.js`), join(out, 'core', `${n}.wasm.js`)]),
  [join(langDir, '4.0.0_best_int', 'eng.traineddata.gz'), join(out, 'lang', 'eng.traineddata.gz')],
]

for (const [from, to] of files) {
  if (!existsSync(from)) {
    console.error(`OCR asset missing: ${from}`)
    process.exit(1)
  }
  mkdirSync(dirname(to), { recursive: true })
  copyFileSync(from, to)
}
console.log(`OCR assets: ${files.length} files in public/ocr`)
