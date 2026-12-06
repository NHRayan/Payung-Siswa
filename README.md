<div align="center">

<img src="docs/assets/banner.svg" alt="Payung Siswa: know what to do next" width="100%" />

<br />

[![CI](https://github.com/NHRayan/Payung-Siswa/actions/workflows/ci.yml/badge.svg)](https://github.com/NHRayan/Payung-Siswa/actions/workflows/ci.yml)
[![Live](https://img.shields.io/badge/live-payung--siswa.vercel.app-0B0D12?logo=vercel&logoColor=white)](https://payung-siswa.vercel.app)
![Next.js](https://img.shields.io/badge/Next.js-16-0B0D12?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%2017-3ECF8E?logo=supabase&logoColor=white)
![Tests](https://img.shields.io/badge/tests-416%20unit%20%2B%207%20pgTAP-C2490D)
![PWA](https://img.shields.io/badge/PWA-offline%20ready-FF9A4D)
![Licence](https://img.shields.io/badge/licence-all%20rights%20reserved-8FA8CC)

**[Open the app](https://payung-siswa.vercel.app)** · [Product tour](#product-tour) · [Architecture](#architecture) · [Ask NHR](#ask-nhr-rules-decide-ai-explains) · [Privacy](#privacy-by-design) · [Run it locally](#run-it-locally) · [Docs](docs/README.md)

</div>

---

## The problem

International students at UTM Kuala Lumpur renew their student pass every year. The rules are scattered across UTM, EMGS and Immigration pages. The deadlines are unforgiving: miss the last day and the **RM154 Special Pass** applies. The checklist spans four offices, and the help desks keep office hours.

Most students learn the process from friends, a few days too late.

## What Payung does

> **Payung** is Malay for *umbrella*. One calm plan that keeps the whole journey covered.

| | |
|---|---|
|  **Your own dates, computed** | Enter your pass expiry once. A deterministic rules engine works out when to start, when to submit and the last safe day, and counts down. |
|  **The counter checklist, in order** | Passport copies, photos, MJIIT letters, MyUTM slips, fees. Each step links to its official source, and nothing is ever guessed. |
|  **Ask NHR** | Questions answered from 14 verified facts. It uses AI when available, an offline engine when not, and always shows its sources. |
|  **Reminders without email** | Web push to the phone or laptop, even when Payung is closed. Free, private and on time. |
|  **Requests that reach a person** | Book a UTM International visit, ask the International Student Society, or request a letter. There is one case and one timeline. |
|  **Documents never leave the phone** | OCR runs in the browser. Photos and scanned text stay on the device. Passport numbers are never stored. |
|  **A real staff workspace** | Queue, case threads, availability, team access and a Control Room, all behind an authenticator app. |

---

## Product tour

<table>
<tr>
<td width="62%"><img src="docs/assets/screens/landing-laptop.jpg" alt="Landing page on a laptop" /></td>
<td width="38%"><img src="docs/assets/screens/landing-phone.jpg" alt="Landing page on a phone" /></td>
</tr>
<tr>
<td colspan="2" align="center"><sub><b>Landing.</b> The sky follows the live Kuala Lumpur forecast for the next six hours. The canopy follows your pointer and holds the rain off.</sub></td>
</tr>
</table>

<details>
<summary><b>☁️ See the weather skies</b> (thunder, hot sun, clear night)</summary>
<br />

| Thunderstorm | Hot and sunny | Clear night |
|---|---|---|
| <img src="docs/assets/screens/sky-thunder.jpg" alt="Thunder sky" /> | <img src="docs/assets/screens/sky-hot.jpg" alt="Hot sky" /> | <img src="docs/assets/screens/sky-night.jpg" alt="Night sky" /> |

Eight scenes in total: thunder with lightning, rain, drizzle, wind, hot sun with heat shimmer, sunny, drifting cloud and a twinkling clear night. The forecast comes from [Open-Meteo](https://open-meteo.com) (no key needed) and is cached for 30 minutes. Any failure falls back to monsoon rain. Every scene respects `prefers-reduced-motion`.

</details>

<table>
<tr>
<td width="33%"><img src="docs/assets/screens/home-phone.jpg" alt="Student home on a phone" /></td>
<td width="33%"><img src="docs/assets/screens/ask-phone.jpg" alt="Ask NHR on a phone" /></td>
<td width="33%"><img src="docs/assets/screens/settings-laptop.jpg" alt="Settings" /></td>
</tr>
<tr>
<td align="center"><sub><b>Home.</b> The single next step, with your dates.</sub></td>
<td align="center"><sub><b>Ask NHR.</b> Your own renewal dates, offline.</sub></td>
<td align="center"><sub><b>Settings.</b> Profile, reminders, data.</sub></td>
</tr>
</table>

<details>
<summary><b>See the admin Control Room</b> (sample data)</summary>
<br />
<img src="docs/assets/screens/control-room.jpg" alt="Control Room with sample data" />

What needs a person, two weeks of activity, Ask NHR quality and live system health. Rates stay hidden until at least five answers exist, so no single student can be identified from a percentage.

</details>

---

## Architecture

```mermaid
flowchart TB
  subgraph Device["📱 Student's phone or laptop · installable PWA"]
    direction LR
    OCR["OCR in the browser"] -.->|text never leaves| Store[("Local store<br/>dates · checklist")]
    UI["Next.js app<br/>4 languages"] <--> Store
    SW["Service worker<br/>offline · push"]
  end

  subgraph Vercel["▲ Vercel · Node runtime"]
    direction LR
    Proxy["Pages + proxy.ts<br/>CSP · locale · gate"] --> API["route() wrapper<br/>origin · limits · auth · Zod"]
    API --> Engine["Rules engine<br/>deterministic dates"]
    API --> NHR["Ask NHR<br/>retrieve · redact · validate"]
    API --> Jobs["Hourly jobs<br/>push · rollups · retention"]
  end

  subgraph Data["⚡ Supabase · Singapore"]
    direction LR
    Auth["Auth<br/>passwords · TOTP"]
    PG[("Postgres 17<br/>RLS · audit log")]
  end

  subgraph Ext["Outside services"]
    direction LR
    OR["OpenRouter<br/>free models"]
    Push["Browser push<br/>services"]
    OM["Open-Meteo<br/>KL forecast"]
    GH["GitHub Actions<br/>hourly keepalive"]
  end

  UI --> Proxy
  API --> Auth
  API --> PG
  NHR -->|redacted question + facts| OR
  Jobs -->|due reminders| Push -.-> SW
  Proxy -.->|landing sky · cached 30 min| OM
  GH -->|/api/cron/tick| Jobs

  classDef ink fill:#15171F,stroke:#FF9A4D,color:#FFFFFF
  classDef paper fill:#FFF0E3,stroke:#C2490D,color:#14161C
  classDef ext fill:#F7F6F3,stroke:#8FA8CC,color:#14161C
  class UI,Store,OCR,SW ink
  class Proxy,API,Engine,NHR,Jobs,Auth,PG paper
  class OR,Push,OM,GH ext
```

<details>
<summary><b>The request pipeline:</b> what every API call goes through</summary>
<br />

```mermaid
flowchart LR
  R[Request] --> O{Same origin<br/>or allow-listed?}
  O -- no --> X1[403]
  O -- yes --> L{Rate limit<br/>escalating waits}
  L -- over --> X2[429 + exact wait]
  L -- ok --> A{Auth level<br/>none · user · aal2}
  A -- missing --> X3[401 / MFA required]
  A -- ok --> Z{Zod body<br/>and size}
  Z -- invalid --> X4[400 with field errors]
  Z -- valid --> H[Handler] --> E[Envelope + safe log]
```

Staff and admin routes add a live role check on every call, so a revoked role stops working at once. Destructive admin actions (suspend, reset authenticator) also need an authenticator check from the last 10 minutes.

</details>

### Monorepo

```text
Payung-Siswa/
├── apps/
│   └── web/                     Next.js 16 app (student app, staff workspace, API)
│       ├── src/app/[locale]/    Student pages in en · ms · zh-Hans · ar
│       ├── src/app/staff/       Staff and admin workspace (authenticator required)
│       ├── src/app/api/         67 route handlers behind one route() wrapper
│       ├── src/lib/server/      Sessions, cases, Ask NHR, push, insights, jobs
│       ├── src/lib/nhr/         Verified facts and the offline engine
│       └── messages/            Translations
├── packages/
│   ├── engine/                  Deterministic rules: renewal windows and countdowns
│   └── contract/                Zod schemas shared by client, server and tests
├── supabase/
│   ├── migrations/              10 migrations, RLS on every table
│   └── tests/                   pgTAP suites for policies and functions
├── docs/                        Architecture, runbooks, handoffs, assets
└── tools/                       Header, secret and seed checks used by CI
```

<details>
<summary><b>Codebase at a glance</b></summary>
<br />

```mermaid
pie showData
  title Lines of source by area
  "Pages and components (TSX)" : 8832
  "Server library" : 3157
  "Client library" : 2299
  "Design system CSS" : 2253
  "SQL migrations" : 1559
  "API route handlers" : 1134
  "Contract (Zod)" : 1008
  "Rules engine" : 446
```

```mermaid
xychart-beta
  title "Unit tests by package"
  x-axis ["web app", "engine", "contract"]
  y-axis "tests" 0 --> 280
  bar [255, 93, 68]
```

</details>

---

## The renewal timeline

The engine turns one date into the whole plan. These are the real outputs for a pass expiring on **Sunday 14 March 2027**:

```mermaid
timeline
  title Student pass renewal (expiry 14 Mar 2027)
  Mon 7 Dec 2026 : Reminder. The window opens in a week
  Mon 14 Dec 2026 : Start preparing. Request your MJIIT letters
  Thu 14 Jan 2027 : Submit by. UTMKL Services counter, Menara Razak L2
  Thu 28 Jan 2027 : Last day before the RM154 Special Pass
  Sun 14 Mar 2027 : Pass expires
```

Rules: start **3 months** before expiry, submit by **2 months** before, and apply no later than **45 days** before. Every value traces to the [UTM KL renewal page](https://registrar.utm.my/kl/utmklservices-renewalstudentpass/). Anything not verified shows *check with the office*.

---

## Ask NHR: rules decide, AI explains

```mermaid
sequenceDiagram
  autonumber
  actor S as Student
  participant P as Ask NHR page
  participant R as /api/v1/assistant/chat
  participant E as Rules engine
  participant F as Verified facts
  participant M as OpenRouter model

  S->>P: "When should I submit?"
  P->>R: question + plan summary (dates and steps only)
  R->>F: retrieve matching facts (deterministic)
  R->>E: compute the student's dates
  R->>R: redact names, matric, email, passport, dates
  R->>M: redacted question + facts + {{SUBMIT_BY}} placeholders
  M-->>R: JSON answer, cited fact IDs
  R->>R: validate: known citations only, no invented dates, amounts or links
  alt valid
    R->>R: fill placeholders with engine dates
    R-->>P: AI answer + sources
  else invalid, timeout, 429 or no key
    R-->>P: offline engine answer + sources
  end
  P-->>S: answer, sources drawer, "Ask a person"
```

| Guarantee | How it is enforced |
|---|---|
| No date comes from the model | The model only sees placeholders. Any calendar date in its reply rejects the answer. |
| Every factual answer is cited | `supported` or `partial` answers with no valid fact ID are rejected. |
| No personal data reaches the provider | The question is redacted, and the plan is reduced to placeholders. Tested on the exact payload. |
| Injected instructions are ignored | Sources are framed as data. Replies with foreign links, amounts or citations are rejected. |
| Always answers | The offline engine handles no key, the daily cap, timeouts, 429s, invalid replies and no signal. |
| Emergencies never wait | Questions about emergencies go straight to 999 and PKU, without calling the model. |

All of these are [evaluation tests](apps/web/src/lib/server/__tests__/nhr-ai.test.ts) that run in CI, alongside a [gold set of real student questions](apps/web/src/lib/nhr/__tests__/understanding.test.ts) that must keep scoring 90% or more.

### How Ask NHR learns

```mermaid
flowchart LR
  Q[Student question] --> U[Understand<br/>kind, topics, follow-up, plan]
  U --> R{Route}
  R -- direct, strong match --> A1[Checked fact or<br/>approved answer]
  R -- why / what if / how / my situation --> A2[AI explains<br/>from the same facts]
  A1 --> L[(Redacted log<br/>no user id)]
  A2 --> L
  L -- weak, unmatched or disliked --> RQ[Admin review queue]
  RQ -- approve once --> AA[(Approved answers<br/>+ phrasings)]
  AA --> R
  F[Helpful / not helpful] --> W[(Item weights)]
  W --> R
  AA & L --> D[JSONL dataset<br/>for a UTM model]
```

- **Routing:** direct questions get an instant answer from checked facts; the free model's daily allowance is kept for questions that need an explanation.
- **Conversation:** the last three turns travel with each question, so "and how much is it?" works. Replies end with follow-up suggestions.
- **Memory (opt-in):** topics asked and plans stated ("Planning to travel (january)"), redacted, so NHR can follow up next time. Off deletes it.
- **Reinforcement:** each rating moves the cited items up or down (a Beta prior, weight 0.6 to 1.4). Verified wording never changes; only ranking does.
- **Human in the loop:** admins answer a group of similar questions once at `/staff/ask`; the questions students asked become phrasings that teach retrieval.
- **Dataset:** approved answers and well-rated replies export as chat-format JSONL, only from students who allowed it.

---

## Reminders without email

```mermaid
sequenceDiagram
  participant D as Student's device
  participant A as Payung API
  participant DB as Postgres
  participant C as Hourly cron
  participant B as Browser push service

  D->>A: subscribe (push address + reminder times from the engine)
  A->>DB: upsert push_subscriptions
  Note over D,A: the schedule re-syncs whenever the plan changes
  loop every hour
    C->>A: /api/cron/tick
    A->>DB: claim due reminders once (push_sent)
    A->>B: VAPID-signed notification
    B-->>D: shown even when Payung is closed
  end
```

This works on Android, Windows, macOS and Linux browsers, and on iPhone once Payung is added to the Home Screen (iOS 16.4+).

---

## Privacy by design

```mermaid
flowchart TB
  subgraph Phone["Stays on the phone"]
    A1[Document photos]
    A2[OCR text]
    A3[Expiry dates and checklist]
    A4[Ask NHR thread]
  end
  subgraph Server["Sent to Payung, only when needed"]
    B1[Account: name, email, matric]
    B2[Requests you choose to send]
    B3[Reminder titles and times, if push is on]
  end
  subgraph AI["Sent to the AI provider"]
    C1[Redacted question]
    C2[Public verified facts]
  end
  A3 -.->|dates replaced by placeholders| C1
  B2 --> Staff[Office staff in scope]
```

- **Never stored:** passport numbers, document images, OCR text and Ask NHR questions.
- **Access control:** RLS is on for every table, and server-only tables have no policies at all. Staff scope is checked in SQL by `private.staff_in_scope`.
- **Accountability:** every role grant, password reset, authenticator reset, user view and suspension writes to `audit_logs`.
- **PDPA-aligned:** Privacy Notice, data export, deletion within 30 days, and replies to data requests within 21 days.

---

## Who can do what

| Capability | Student | Society rep | Office staff | Admin |
|---|:---:|:---:|:---:|:---:|
| Plan, checklist, Ask NHR, reminders | ✅ | ✅ | ✅ | ✅ |
| Send requests and book visits | ✅ | | | |
| Queue and case threads in scope | | ✅ Society | ✅ Office | ✅ All |
| Publish availability | | ✅ | ✅ | ✅ |
| Team access, password and authenticator resets | | | | ✅ |
| Control Room, users, feedback | | | | ✅ |
| Second factor (TOTP) required | | ✅ | ✅ | ✅ |

```mermaid
stateDiagram-v2
  direction LR
  [*] --> open: student sends
  open --> triage: staff picks up
  triage --> awaiting_student: needs information
  awaiting_student --> in_progress: student replies
  triage --> in_progress
  in_progress --> resolved
  resolved --> closed
  open --> closed: cancelled
```

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| App | Next.js 16 App Router, React 19 | Server components, route handlers and streaming on one runtime |
| Language | TypeScript (strict), Zod | One contract package validates client, server and tests |
| Data | Supabase Postgres 17, postgres.js | RLS, private SQL functions, pgTAP-tested |
| Auth | Supabase Auth, HttpOnly cookies, TOTP | Password accounts with no email, and an authenticator for staff |
| AI | OpenRouter free models router | Behind a server adapter with redaction, validation and an offline fallback |
| Push | Web Push (VAPID) | Free reminders, even with the app closed |
| i18n | next-intl | English, Bahasa Melayu, Simplified Chinese and Arabic (RTL) |
| Quality | Vitest, pgTAP, header, secret and token lint | Run on every pull request |
| Hosting | Vercel, Supabase Singapore | Close to Kuala Lumpur |

---

## Run it locally

**Requirements:** Node 22 and pnpm 12.

```bash
git clone https://github.com/NHRayan/Payung-Siswa.git
cd Payung-Siswa
pnpm install

# Preview with built-in sample data (no keys needed)
cd apps/web
npx msw init public --save=false
PORT=3100 pnpm dev
# open http://localhost:3100/en/home?mock
```

To connect real services, copy [`apps/web/.env.example`](apps/web/.env.example) to `apps/web/.env.local` and fill in the Supabase keys. Ask NHR, push and mail are all optional, and the app degrades gracefully without each one.

<details>
<summary><b>Quality gates</b> (the same ones CI runs)</summary>

```bash
pnpm check:headers        # author headers, no forbidden trailers
pnpm typecheck            # every package
pnpm test                 # web, engine and contract
pnpm check:secrets        # no keys in the tree
pnpm db:test              # pgTAP against a throwaway Postgres
cd apps/web && node tools/token-lint.mjs   # design tokens only, no stray colours
```

</details>

---

## Roadmap

- [x] **Round 1:** Ink and Saffron identity, interactive landing, smart dashboard
- [x] **Round 2:** sign-up with no email, Ask NHR (AI and offline), web push reminders, weather landing
- [x] **Round 3:** Control Room, Users, Feedback, audited password and authenticator resets
- [x] **Round 4:** conversational Ask NHR with routing, follow-ups and opt-in memory; review queue, approved answers and feedback-ranked retrieval; training dataset export; profile sync so staff see names and matric numbers
- [x] **Round 5:** one sign-in for everyone with the authenticator step for staff; People admin (activity, roles, resets); live weather card; Home quotes; legacy pages retired; Amber the cat; Academic hub by document type; anonymous page and feature usage for admins
- [ ] Full Malay, Chinese and Arabic translations of every screen (Ask NHR, sign-in and the new parts are done), plus the Malay Privacy Notice
- [ ] Playwright end-to-end tests in CI, and removal of the remaining inline styles

---

## Documentation

| | |
|---|---|
|  [Architecture](docs/ARCHITECTURE.md) | Deeper diagrams: data model, jobs, security layers |
|  [Runbooks](docs/runbooks/README.md) | What to do when the site, AI, email or a key goes wrong |
|  [Contributing](CONTRIBUTING.md) | How changes are proposed and checked |
|  [Security](SECURITY.md) | How to report a vulnerability |

---

<div align="center">

**Designed and developed by [Nahid Hasan Rayan](https://github.com/NHRayan)**

Payung Siswa is an independent student project. It is not an official service of UTM, EMGS or the Immigration Department of Malaysia.

The concept, design, content and source code are the intellectual property of Nahid Hasan Rayan.<br />
© 2026 Nahid Hasan Rayan. All rights reserved. See [LICENSE](LICENSE).

</div>
