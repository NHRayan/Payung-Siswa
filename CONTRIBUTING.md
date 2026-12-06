# Contributing

Payung Siswa is a private project by Nahid Hasan Rayan. Contributions are welcome **by invitation**. If you would like to help, write to nhrayan@gmail.com first.

## How changes are made

1. Branch from `main`: `feat/<topic>`, `fix/<topic>` or `docs/<topic>`.
2. Keep each pull request to one idea, with tests for any behaviour you change.
3. Use the commit style already in the history: `feat(scope): …`, `fix(scope): …`, `docs: …`.
4. Run the gates locally before pushing:

   ```bash
   pnpm check:headers && pnpm typecheck && pnpm test && pnpm check:secrets
   cd apps/web && node tools/token-lint.mjs
   ```

5. Open a pull request using the template. CI must be green, and the Vercel preview must work on a phone.

## House rules

| Rule | Why |
|---|---|
| Every source file starts with `// Author: Nahid Hasan Rayan (NHR)` (CSS: `/* … */`, SQL: `-- …`, YAML: `# …`) | Authorship is checked in CI |
| Rules decide, AI explains, people resolve | No model output may set a date, fee or requirement |
| Only verified facts; unknown values say "check with the office" | Students act on what we show |
| Document photos and OCR text stay on the device | Privacy promise |
| Colours come from tokens in `globals.css`; gradients only in `night-field.module.css` | Enforced by token lint |
| Database changes are new migrations, never edits to applied ones | The migration ledger must match production |
| Each landing word, feature and button appears once | Landing copy rule |

## Database changes

Write a new file in `supabase/migrations/` named `YYYYMMDDHHMMSS_topic.sql`, with a pgTAP test in `supabase/tests/` when it adds policies or functions. Production migrations are applied only after the owner approves that exact migration.
