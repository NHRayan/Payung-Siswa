# Payung Siswa — web frontend

Phone-first frontend for Payung, per FRONTEND_SPEC.md (Monsoon design system, DESIGN_SYSTEM.md §12 tokens).

## Run

```bash
# from the monorepo root
pnpm install
pnpm --filter web dev          # http://localhost:3000
```

### Mock-first (no database required)

The API routes need Postgres/Supabase. The frontend does not. Add `?mock` to any URL
(or set `localStorage.payung-mock = '1'`) and MSW serves every endpoint from
`@payung/contract/seed` — the same data the backend seeds from.

```bash
open http://localhost:3000/en/check?mock
```

The rules checker runs entirely client-side through `@payung/engine` (checkObligation),
with a build-time fallback ruleset (`src/lib/ruleset.fallback.json`) so Check works on
first load, offline, or when the API is down.

## Structure

- `src/app/[locale]/…` — student screens (en, ms, zh-Hans, ar; ar is RTL)
- `src/components/result/` — ResultCard, NeedsVerificationPanel, ProofLedger, BandLadder
- `src/lib/` — useToday (KL clock, demo override), useRuleSet (ETag + cache + fallback),
  local repository (zod-validated, versioned, quota-safe), telemetry (opt-in, client-side
  guard mirrors the server zod), lite assistant matcher, .ics generator
- `messages/{en,ms,zh-Hans,ar}.json` — next-intl catalogues; en is the reviewed source,
  other locales backfill to English where untranslated (CI: unreviewed legal/financial
  sentences render English beside)

## Quality gates

```bash
pnpm --filter web typecheck
pnpm --filter web test        # vitest + jsdom
pnpm --filter web build
```
