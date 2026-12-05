#!/usr/bin/env node
// Author: Nahid Hasan Rayan (NHR)
// Token lint: no raw hex outside the :root token block, no forbidden Tailwind-style classes,
// no shadow-lg, no gradients, no blur. CI greps for violations — this is that grep.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

const FORBIDDEN = [
  /#[0-9a-fA-F]{3,8}\b/,
  /\bshadow-(sm|md|lg|xl|2xl)\b/,
  /gradient/,
  /\bbackdrop-blur\b/,
  /\bblur-(sm|md|lg)\b/,
  /\btext-(xs|sm|lg|xl|2xl|3xl|4xl)\b/,
  /\bbg-(black|white|gray|red|blue|green|yellow)-\d+\b/,
]

// Allow-list: the :root and [data-theme] token blocks in globals.css, plus known legitimate uses.
const ALLOWED_FILES = new Set([
  'src/app/globals.css', // tokens live here
  'public/manifest.webmanifest', // PWA colours are platform-facing, mirror the tokens
])
const ALLOWED_PATTERN = [
  /^src\/lib\/qr\.ts$/, // QR needs literal ink/canvas colours for rasterization
  /^src\/styles\/night-field\.module\.css$/, // the Night Field background: the single place gradients are allowed
  /^src\/lib\/server\/templates\//, // email clients ignore stylesheets, so templates carry literal token colours
]
const ALLOWED_LINES = [
  /box-shadow: 0 1px 2px rgba\(11, 22, 38, 0.06\)/, // the single allowed card shadow
  /rgba\(11, 22, 38,/, // ink-derived overlays from the design system
]

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) {
      if (name === 'node_modules' || name === '.next' || name === 'public' || name === '.git') continue
      yield* walk(p)
    } else if (/\.(tsx?|css|mjs)$/.test(name)) {
      yield p
    }
  }
}

const violations = []
const rel = (p) => p.replace(/\\/g, '/').replace(ROOT, '')

// globals.css: hex only inside :root { } and [data-theme] blocks.
function lintGlobalsCss(path) {
  const lines = readFileSync(path, 'utf8').split('\n')
  let inTokenBlock = false
  lines.forEach((line, i) => {
    if (/^:root|^(\[data-theme)/.test(line.trim())) inTokenBlock = true
    if (inTokenBlock && /\}/.test(line)) inTokenBlock = false
    if (!inTokenBlock && /#[0-9a-fA-F]{3,8}\b/.test(line)) {
      violations.push(`${rel(path)}:${i + 1}: raw hex outside the token block: ${line.trim()}`)
    }
  })
}

for (const path of walk(join(ROOT, 'src'))) {
  const r = rel(path)
  if (ALLOWED_FILES.has(r) || ALLOWED_PATTERN.some((p) => p.test(r))) continue
  if (r.endsWith('.css')) {
    if (r !== 'src/app/globals.css') lintGlobalsCss(path)
    continue
  }
  const lines = readFileSync(path, 'utf8').split('\n')
  lines.forEach((line, i) => {
    if (ALLOWED_LINES.some((p) => p.test(line))) return
    for (const pat of FORBIDDEN) {
      if (pat.test(line)) {
        violations.push(`${r}:${i + 1}: forbidden pattern ${pat}: ${line.trim().slice(0, 100)}`)
        break
      }
    }
  })
}

if (violations.length) {
  console.error(`Token lint: ${violations.length} violation(s)`)
  for (const v of violations) console.error('  ' + v)
  process.exit(1)
}
console.log('Token lint: clean')
