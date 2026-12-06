# Security policy

Payung Siswa handles student accounts and support requests, so security reports are taken seriously and answered quickly.

## Reporting a vulnerability

Email **nhrayan@gmail.com** with the subject `Payung security`. Include:

- what you found and where (URL, route or file)
- steps to reproduce, and what an attacker could do with it
- your name or handle if you would like credit

Please do not open a public issue, test against other people's accounts, or access data that is not yours.

| What you can expect | When |
|---|---|
| Acknowledgement | within 2 days |
| First assessment | within 7 days |
| Fix or mitigation for high-severity issues | as soon as possible, usually within 14 days |

## Scope

- `https://payung-siswa.vercel.app` and its `/api` routes
- this repository's code, migrations and CI

Out of scope: denial of service, social engineering, and findings in third-party services (Supabase, Vercel, OpenRouter) that should go to those vendors.

## How Payung protects data

- Row Level Security on every table. Server-only tables have no client policies.
- Staff and admin routes require a second factor and a live role check on every call.
- Destructive admin actions need a recent authenticator check, and every one is audited.
- Document photos and OCR text never leave the device. Passport numbers are never stored.
- Ask NHR sends only a redacted question and public facts to the AI provider.
- CI blocks committed secrets, and dependency audits run on every pull request.

Operational playbooks live in [`docs/runbooks`](docs/runbooks/README.md).
