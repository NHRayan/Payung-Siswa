# Architecture

This document goes one level below the [README](../README.md): how data is shaped, how jobs run, and where each security decision is enforced.

- [Principles](#principles)
- [Data model](#data-model)
- [Request lifecycle](#request-lifecycle)
- [Staff sign-in with an authenticator](#staff-sign-in-with-an-authenticator)
- [Scheduled jobs](#scheduled-jobs)
- [Ask NHR internals](#ask-nhr-internals)
- [Security layers](#security-layers)
- [Front end](#front-end)

## Principles

| Principle | In code |
|---|---|
| **Rules decide, AI explains, people resolve** | Dates come only from `packages/engine`. The AI fills placeholders and cites fact IDs, and requests go to people. |
| **Private by default** | The local store (`apps/web/src/lib/repo.ts`) holds dates, checklist and profile. The server gets only what a feature needs. |
| **One case, one owner, one timeline** | Visits, questions and letters are all `cases`, with `case_events` and `case_messages`. |
| **Enforce in the database, repeat in the route** | RLS and `private.*` functions, plus `requireAdmin` and `requireStaff` checks on every call. |
| **Fail soft** | No AI key leaves the offline engine. No push keys means push is off but not failing. No mail channel leaves the outbox waiting. |

## Data model

The core of the service desk and the account side, simplified. The diagram leaves out audit, metrics and content tables.

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "has"
  AUTH_USERS ||--o{ STAFF_ROLES : "may hold"
  AUTH_USERS ||--o| ADMINS : "may be"
  PROFILES ||--o{ CASES : "opens"
  CASES ||--o{ CASE_EVENTS : "timeline"
  CASES ||--o{ CASE_MESSAGES : "thread"
  CASES ||--o| APPOINTMENTS : "may book"
  APPOINTMENT_TYPES ||--o{ APPOINTMENT_SLOTS : "offers"
  APPOINTMENT_SLOTS ||--o{ APPOINTMENTS : "fills"
  OFFICES ||--o{ APPOINTMENT_TYPES : "runs"
  OFFICES ||--o{ STAFF_ROLES : "scopes"
  AUTH_USERS ||--o{ PUSH_SUBSCRIPTIONS : "devices"
  PUSH_SUBSCRIPTIONS ||--o{ PUSH_SENT : "sent once"

  CASES {
    uuid id
    text public_ref "PS-K7M4Q8"
    text case_type "visit, question, letter"
    text status "open to closed"
    text owner_role "utm_staff or iss"
    int version "optimistic concurrency"
  }
  CASE_MESSAGES {
    text sender_role
    text visibility "student or internal"
  }
  STAFF_ROLES {
    text role "utm_staff or iss"
    text status "active or revoked"
    text reason "audited"
  }
  PUSH_SUBSCRIPTIONS {
    text endpoint "unique per browser"
    jsonb schedule "titles and times only"
  }
```

Every foreign key to `auth.users` and `profiles` cascades or sets null, so deleting an account is a single, safe operation.

## Request lifecycle

```mermaid
sequenceDiagram
  participant B as Browser
  participant X as proxy.ts
  participant W as route()
  participant S as Service (lib/server)
  participant P as Postgres

  B->>X: GET /en/home
  X->>X: nonce CSP, locale, account gate
  X-->>B: page shell
  B->>W: POST /api/v1/... (same origin)
  W->>W: origin check
  W->>P: private.rate_limit_check
  W->>W: session from HttpOnly sb-* cookies
  W->>W: Zod parse, size limit
  W->>S: typed body + user
  S->>P: scoped query or private.* function
  S-->>W: result
  W-->>B: JSON (errors: code, message, requestId)
```

## Staff sign-in with an authenticator

```mermaid
sequenceDiagram
  actor U as Staff member
  participant P as /staff/sign-in
  participant A as Payung API
  participant SA as Supabase Auth

  U->>P: email + password
  P->>A: password sign-in
  A->>SA: sign in (aal1)
  A-->>P: mfa/status
  alt first time
    P->>A: mfa/enroll
    A-->>P: QR code + secret
    U->>P: 6-digit code
  else returning
    U->>P: 6-digit code
  end
  P->>A: mfa/verify
  A->>SA: challenge + verify (aal2)
  A-->>P: workspace unlocked
  Note over A: every staff call re-checks aal2 and the live role
```

## Scheduled jobs

GitHub Actions calls `/api/cron/tick` every hour with `CRON_SECRET`. Each step records a row in `job_runs`, and a failing step never stops the others.

| Step | Cadence | Does |
|---|---|---|
| `keep_alive` | every tick | Keeps the free database awake. Marks the run for health checks. |
| `rollups` | every tick | Daily counters for the Control Room |
| `reminders_send` | every tick | Queues due reminder emails (waits if no mail channel) |
| `outbox_send` | every tick | Sends queued email (skips with no mail channel) |
| `push_send` | every tick | Sends due web push reminders, once each |
| `reminders_generate` | daily | Builds reminder rows from rules |
| `owner_digest` | daily | Summary for the owner |
| `retention` | daily | Deletes data past its retention period |
| `rule_freshness`, `health_snapshot` | daily | Source review and health history |
| `link_health` | weekly | Checks Student Kit links |

## Ask NHR internals

| Stage | File | Notes |
|---|---|---|
| Facts | `src/lib/nhr/facts.ts` | 23 verified statements, each with an official URL |
| App guide | `src/lib/nhr/guide.ts` | 15 how-to items about Payung's own features |
| Understanding | `src/lib/nhr/understand.ts` | Question kind, topics (with Malay synonyms), follow-ups, stated plans, clarifying questions |
| Retrieval | `src/lib/nhr/knowledge.ts` | Intents, keywords and phrase similarity, weighted by student ratings; approved answers first |
| Routing | `src/lib/server/nhr-ai.ts` (`chooseRoute`) | Direct answer, approved answer, AI explanation, or "ask a person" |
| Learning store | `src/lib/server/nhr-store.ts` | Redacted question log, review clusters, approved answers, item stats, opt-in memory, dataset export |
| Offline answer | `src/lib/nhr/offline.ts` | Engine dates, checklist progress, next actions |
| Redaction | `src/lib/server/nhr-ai.ts` | Email, phone, matric, passport-like numbers, names, every date format |
| Model call | `src/lib/server/nhr-ai.ts` | OpenRouter, JSON mode, low hidden reasoning, 22 s timeout |
| Validation | `src/lib/server/nhr-ai.ts` | Schema, known citations, no dates, amounts or links outside the facts |
| Logging | `ai_calls`, `nhr_questions` | Counts and outcome in `ai_calls`. The redacted question and answer in `nhr_questions`, with no user id, unless the student turned it off. |

```mermaid
flowchart LR
  Q[Question] --> I{Emergency?}
  I -- yes --> E[999 and PKU now]
  I -- no --> K{Key set and<br/>under daily cap?}
  K -- no --> OFF[Offline engine]
  K -- yes --> M[Model call]
  M -- timeout / 429 / error --> OFF
  M --> V{Valid?}
  V -- no --> OFF
  V -- yes --> FILL[Fill engine dates] --> AI[AI answer]
```

## Security layers

```mermaid
flowchart TB
  L1["Browser · nonce CSP · HttpOnly cookies · no secrets in bundles"]
  L2["Edge of the app · origin check · escalating rate limits · body size limits"]
  L3["Route · Zod schemas · auth level · live role and scope checks · recent TOTP for destructive actions"]
  L4["Service · scoped SQL · private.* security definer functions · audit writes"]
  L5["Database · RLS on every table · no client policies on server tables · cascading deletes"]
  L1 --> L2 --> L3 --> L4 --> L5
```

## Front end

- **Design tokens** in `globals.css` (the Ink and Saffron palette, plus motion tokens). Token lint blocks raw colours and gradients elsewhere.
- **Type:** Instrument Serif for display, Geist for the interface, Geist Mono for data.
- **Motion:** `transform` and `opacity` only, paused off-screen, and still under `prefers-reduced-motion`.
- **Locales:** `en`, `ms`, `zh-Hans`, `ar` with English fallback. Arabic renders right to left.
- **Offline:** the service worker caches the shell, and the offline engine answers questions with no signal.
