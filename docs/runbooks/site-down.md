# Site down

Author: Nahid Hasan Rayan (NHR)

**How you notice:** keepalive cron emails stop, or a student reports it, or `curl https://payung-siswa.vercel.app/api/health` is not `{"ok":true}`.

**Check, in order (cheapest first):**

1. `curl -s https://payung-siswa.vercel.app/api/health` — 200 `{"ok":true}` means the app and the database are both alive. If you get 503 `{"ok":false}`, the database is the problem: go to [Supabase paused](supabase-paused.md).
2. If the health endpoint itself errors (500/timeout), the deployment is the problem: `npx vercel ls` — check the latest production deployment is **Ready**. A failed build shows as ERROR; redeploy with `npx vercel --prod`.
3. `npx vercel logs https://payung-siswa.vercel.app` — look for repeated `INTERNAL` errors with a `requestId`; the same request id in Sentry/the admin error page tells you the exception.
4. Check Vercel status (status.vercel.com) and Supabase status for an incident before debugging your own code.

**If it is the code:** roll forward, not back — the previous deployment URL still serves from `npx vercel ls`; a fix commit through CI is usually faster than a rollback and keeps the audit trail.

**Confirm:** health returns `{"ok":true}`, the keepalive workflow's next hourly run goes green, and the admin health endpoint (`/api/v1/admin/health`) shows a fresh cron age.
