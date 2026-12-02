# User data request

Author: Nahid Hasan Rayan (NHR)

A student asks for a copy of their data or its deletion.

**They can do both themselves** (by design — this is the product's privacy story):

- Export: Account page → "Download my data" → `GET /api/v1/me/export` (every row about them: profile, consents, obligations, journeys, reminders, kit progress, their problem reports, outbox status) as a JSON attachment.
- Delete: Account page → "Delete my account" → typed confirmation → `DELETE /api/v1/me`. This runs `private.delete_user_data` (removes every user row, nulls telemetry references, keeps anonymised problem reports), then removes the auth user, then writes one *hashed* audit row.

**If you must do it for them** (lost access), via the admin API (MFA + TOTP required):

1. Find the user: `GET /api/v1/admin/users?q=<email>`.
2. For a copy: their data is exportable only by them — for a support request, export through `GET /api/v1/me/export` signed in as them, or read the same tables through the admin detail endpoint.
3. For deletion: `DELETE /api/v1/admin/users/:id` (audited, idempotent).

**Proof it worked:** pgTAP's delete suite already proves zero residual rows; operationally, re-fetching the user id returns 404, and the audit log shows `user.delete` with a 16-hex-char hash, never the raw id.

**Never:** email yourself a data export (it contains their rows). Hand it over through the app's download or a one-time secure channel only.
