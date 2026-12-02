// Author: Nahid Hasan Rayan (NHR)
import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  esbuild: { jsx: 'automatic' },
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'jsdom',
    // tsconfig sets jsx: preserve for Next.js; vitest transforms with esbuild jsx automatic.
    typecheck: { enabled: false },
  },
})
