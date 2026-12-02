# Email quota exhausted

Author: Nahid Hasan Rayan (NHR)

Brevo free tier is ~300 emails/day; the app's own cap is `email_daily_budget` (default 250) in app settings, set deliberately lower so support mail always fits.

**How you notice:** the owner digest reports "email budget at N% of the daily cap", or the admin health endpoint shows `email.sentToday` near `email.budget`.

**Do:**

1. Do nothing urgent — the sender stops cleanly: rows stay `queued` in `email_outbox` with `next_attempt_at` advanced, and the next day's tick drains them. Priority order (1 auth-adjacent, 2 support, 3 reminders) means nothing important is dropped.
2. Check what is consuming the budget: admin health → `sentToday`; if reminders dominate, that is expected; if a burst of problem-report confirmations, check `/api/v1/admin/problems` for spam.
3. If the cap is genuinely too low (real growth), raise `email_daily_budget` via admin settings (TOTP required). Never set it above ~280 while on the Brevo free plan.
4. If Brevo itself hard-rejects (quota hit at their end), sends mark `failed` with `brevo 429`/`402` in the outbox `error` column; they retry with backoff and recover next day.

**Confirm:** the next day's digest has no budget alert, and `email_outbox` drains to only fresh rows.
