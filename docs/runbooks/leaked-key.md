# Leaked key

Author: Nahid Hasan Rayan (NHR)

A secret (CRON_SECRET, RATE_LIMIT_SALT, BREVO_API_KEY, BREVO_WEBHOOK_SECRET, SUPABASE keys, SENTRY_DSN) has leaked — committed, pasted, or exposed.

**First:** if it is in a commit, the repo is public — treat the secret as burned regardless of removing it. Rotation is the fix; deletion is hygiene.

**Rotate, per secret (Vercel → Project → Settings → Environment Variables, then GitHub repo secrets where used), and redeploy after each:**

- `CRON_SECRET`: generate (e.g. `openssl rand -hex 32`), set in Vercel **and** the GitHub `CRON_SECRET` secret (the keepalive workflow uses it), redeploy, then dispatch the keepalive workflow to confirm green. Until both match, ticks 401 — that is the safe failure.
- `RATE_LIMIT_SALT`: rotate in Vercel, redeploy. Stored IP hashes become garbage; they expire in 2 h anyway. No student-visible effect.
- `BREVO_API_KEY`: rotate in Brevo (Senders & IP → API keys), update Vercel, redeploy. In-flight outbox rows retry with the new key.
- `BREVO_WEBHOOK_SECRET`: rotate in Brevo's webhook settings and Vercel together; a mismatch makes the webhook 401 (safe — events are refused, not forged).
- `SUPABASE_SERVICE_ROLE_KEY`: this is the highest-risk one. Rotate in Supabase (Settings → API), update Vercel, redeploy. **Check `/api/v1/admin/health` and the audit log for activity you do not recognise** — the service key bypasses RLS.
- `SENTRY_DSN`: low risk (ingest-only); rotate in Sentry and Vercel.

**Hygiene:** remove the secret from git history only if it was a real credential — `git filter-repo` or a force-push history rewrite, coordinated with the only contributor (you). Otherwise deleting the file and the rotation above is enough; the CI secret scan (`pnpm check:secrets`) exists to catch future slips.

**Confirm:** every consumer of each rotated secret works: keepalive green, webhook 200, health green, no unexpected audit rows.
