# AI provider failing

Author: Nahid Hasan Rayan (NHR)

The assistant's AI provider (openrouter/ilmu) is erroring, timing out, or degraded.

**How you notice:** no 5xx ever reaches students — by design the chat route degrades to a lite reply with `degraded: true`. You notice via the owner digest ("N cron step(s) failed" does not apply here; watch the admin assistant usage meter) or `ai_calls` rows with `outcome: 'error'/'fallback'` clustering.

**The breaker already did its job:** 3 consecutive failures open the circuit for 30 minutes; everything falls to lite. Nothing is down — students get the deterministic FAQ answers.

**Do, in order:**

1. **Immediate (seconds):** flip `assistant_mode` to `lite` in admin settings (TOTP required). This stops provider spend and hides nothing — the mode ladder is designed so lite *is* the product.
2. Check the provider's status page / your quota (openrouter credits, or the ILMU allocation).
3. Look at recent `ai_calls` rows (service-role query or admin usage meter when wired): `outcome` and `latency_ms` tell you whether it is auth (401/403), quota (429), or timeouts.
4. If it is auth/quota: fix the key/budget in Vercel (`AI_BASE_URL`, `AI_MODEL`, provider key), redeploy, flip mode back to `ai`.
5. If the provider's terms changed (data use): leave it on `lite` — `AI_PROVIDER=none` is an acceptable permanent state by design.

**Confirm:** `ai_calls.outcome` returns to `ok`, the breaker closes after its 30 minutes, and the usage meter shows the daily cap respected.
