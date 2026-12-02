// Author: Nahid Hasan Rayan (NHR)
// The service key must never reach the browser.
// Scans source and, when present, the built client bundle.

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = process.cwd()
const problems: string[] = []

const walk = (dir: string, fn: (p: string) => void) => {
  if (!existsSync(dir)) return

  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    statSync(p).isDirectory() ? walk(p, fn) : fn(p)
  }
}

const SERVER_OK = [
  'apps/web/src/lib/server',
  'apps/web/src/app/api',
  'apps/web/next.config.ts',
]

walk(join(ROOT, 'apps/web/src'), (p) => {
  // Normalise Windows paths to forward slashes.
  const rel = relative(ROOT, p).replace(/\\/g, '/')
  const content = readFileSync(p, 'utf8')

  const isServerModule = SERVER_OK.some(
    (ok) => rel === ok || rel.startsWith(`${ok}/`)
  )

  if (
    /SERVICE_ROLE|DATABASE_URL|CRON_SECRET/.test(content) &&
    !isServerModule
  ) {
    problems.push(`${rel}: server secret referenced outside server modules`)
  }

  if (/NEXT_PUBLIC_\w*(SERVICE|SECRET|DATABASE|CRON)/.test(content)) {
    problems.push(`${rel}: secret exposed through NEXT_PUBLIC_`)
  }
})

walk(join(ROOT, 'apps/web/.next/static'), (p) => {
  if (/SERVICE_ROLE|CRON_SECRET|DATABASE_URL/.test(readFileSync(p, 'utf8'))) {
    problems.push(`${relative(ROOT, p)}: secret name found in client bundle`)
  }
})

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}

console.log('secret scan ok')
