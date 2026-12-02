# Supabase paused

Author: Nahid Hasan Rayan (NHR)

Free-tier Supabase projects pause after ~7 days of inactivity. The keep-alive cron step exists to prevent this; this runbook is for when it still happens (secret rotated wrong, cron broke, or Supabase paused it anyway).

**How you notice:** `/api/health` returns 503 `{"ok":false}` (the database query fails), every route that touches the DB returns 500, and the GitHub keepalive workflow fails.

**Do:**

1. Open the Supabase dashboard → the linked project (`oafhuicxuiijjwqedpyq`, "NHRayan's Project"). A paused project shows a restore banner.
2. Click **Restore**. Takes a few minutes; no data is lost.
3. While it restores, check *why* the keep-alive stopped: GitHub Actions → `keepalive` workflow → the latest failed run's log. The usual causes: `CRON_SECRET` mismatch between GitHub and Vercel (fix: update both to the same value, redeploy), or the workflow file itself (check `.github/workflows/keepalive.yml` still exists on `main`).
4. After restore, force a tick immediately: GitHub Actions → keepalive → **Run workflow**. It should go green.

**Confirm keep-alive is working again:** the next hourly run is green AND `/api/v1/admin/health` shows `lastCron.ageHours` under 2.

**Note:** `RATE_LIMIT_SALT` rotation invalidates stored IP hashes — acceptable, they expire in 2 h anyway.
