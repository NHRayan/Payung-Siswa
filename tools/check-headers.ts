// Author: Nahid Hasan Rayan (NHR)
// Fails the build when a source file lacks the author line, or any file carries an AI tool name or trailer.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, extname } from 'node:path'

const ROOT = process.cwd()
const SKIP = new Set(['node_modules', '.next', '.git', 'coverage', 'pnpm-lock.yaml'])
const AUTHOR = 'Author: Nahid Hasan Rayan (NHR)'
const FORBIDDEN = new RegExp(['cl' + 'aude', 'anth' + 'ropic', 'chat' + 'gpt', 'open' + 'ai', 'co-authored' + '-by', 'gene' + 'rated by'].join('|'), 'i')
const exts: Record<string, string> = { '.ts': '// ', '.tsx': '// ', '.mts': '// ', '.sql': '-- ', '.sh': '# ', '.yml': '# ' }

const files: string[] = []
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue
    const p = join(dir, name)
    statSync(p).isDirectory() ? walk(p) : files.push(p)
  }
}
walk(ROOT)

const problems: string[] = []
for (const f of files) {
  const rel = relative(ROOT, f)
  if (rel.endsWith('.d.ts') || rel.endsWith('.png') || rel.endsWith('.zip')) continue
  const text = readFileSync(f, 'utf8')
  const prefix = exts[extname(f)]
  if (prefix) {
    const lines = text.split('\n')
    const first = lines[0] === '#!/usr/bin/env bash' ? lines[1] : lines[0]
    if (first !== prefix + AUTHOR) problems.push(`${rel}: first line must be "${prefix}${AUTHOR}"`)
  }
  if (!rel.endsWith('check-headers.ts') && FORBIDDEN.test(text)) problems.push(`${rel}: contains a forbidden AI name or trailer`)
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log(`headers ok (${files.length} files scanned)`)
