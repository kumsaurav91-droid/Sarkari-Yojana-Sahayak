# Sarkari Yojana Sahayak

A full-stack web application that helps citizens discover **Indian Central Government welfare schemes**, check eligibility with clear criterion-by-criterion explanations, receive ranked recommendations, and reach the official portal to apply.

> [!IMPORTANT]
> This is an educational/informational discovery platform—**not** an official government website—and it does **not** submit applications on behalf of users. Always verify final eligibility and deadlines on the linked official portal.

---

## Key Features

- **Scheme Discovery & Filtering:** Search and filter **25 seeded Central Government schemes** across 5 categories (`Education and scholarships`, `Employment and business`, `Financial inclusion and security`, `Women and health`, `Agriculture and housing`), target groups, and verification status.
- **Explainable Rule-Based Eligibility Engine:** Evaluates user answers one criterion at a time and explains every condition (`MATCHED`, `NOT_MET`, `UNKNOWN`). Visitors can run checks without creating an account.
- **Personalized Recommendations:** Signed-in users receive schemes ranked against their saved profile, grouped into primary matches and lower-priority alternatives (`Criteria not met` schemes are never recommended).
- **Trilingual Grounded Assistant (English / Hindi / Hinglish):** Understands Devanagari Hindi, Hinglish (e.g., *"mujhe scholarship chahiye"*), and common spelling typos. Works out of the box with deterministic template replies, or uses **Google Gemini** strictly for phrasing within verified guardrails.
- **User Accounts & Privacy Controls:** Local email/password authentication plus optional **Firebase Auth** (Google Sign-In, email verification, password reset), saved schemes, eligibility/recommendation history, and self-service account deletion.
- **Admin Dashboard:** Manage schemes, review queue, home hero slider & category images, user accounts, contact messages, and an append-only verification audit log (`VerificationLog`).

---

## Core Design Principle: Code Decides Eligibility, Not AI

A false *"you are eligible"* can waste an applicant's time and money. Therefore, **all eligibility decisions and rankings are computed deterministically by server-side rules** in [src/services/eligibility.js](src/services/eligibility.js).

### Eligibility States & Precedence

Evaluation follows strict precedence (`UNABLE` → `NOT_MET` → `MORE_INFO` → `MATCHED`):

| Status | Meaning |
|---|---|
| `UNABLE` | The scheme record has incomplete rules or `needs_verification` status |
| `NOT_MET` | At least one mandatory criterion is not satisfied |
| `MORE_INFO` | One or more mandatory criteria are missing (blank answers are never treated as "no") |
| `MATCHED` | All mandatory criteria are satisfied |

### AI Guardrails (Optional Gemini Integration)

When `AI_PROVIDER=gemini` is configured, Gemini only **phrases** the response in [src/services/chatbot.js](src/services/chatbot.js) and [src/services/ai.js](src/services/ai.js):

1. It receives only retrieved matching `SCHEME_RECORDS` and pre-computed `ELIGIBILITY_RESULTS`.
2. Output validation strips any URLs not present in the matched official scheme records.
3. Overclaims (e.g., *"you are eligible"*, *"guaranteed"*) are rejected, automatically falling back to safe deterministic templates.
4. Per-user/IP daily quotas and timeouts protect availability.

---

## System Architecture

```mermaid
flowchart LR
  Browser["Browser (19 Vanilla HTML/CSS/JS Pages)"] -->|HTTPS + CSRF + Session Cookie| Express["Express 4 Server (src/app.js)"]
  Express -->|Mongoose 9 + connect-mongo| MongoDB[("MongoDB / MongoDB Atlas")]
  Express --> Rules["Deterministic Rule Engine & Ranker"]
  Express --> Chat["Trilingual Intent & Template Pipeline"]
  Chat -. "Optional: wording only" .-> Gemini["Google Gemini API"]
  Express -. "Optional: RS256 ID token check" .-> Firebase["Firebase Auth"]
```

A single Node.js/Express server serves both the static frontend (`public/`) and the JSON API (`/api/*`), keeping deployment simple with zero frontend build step.

---

## Tech Stack & Security

| Layer | Technology |
|---|---|
| **Runtime & Server** | Node.js `>=20.19.0` (tested on Node 22 in CI), Express `4.19.2` |
| **Database & Sessions** | MongoDB with Mongoose `9.13.7` and `connect-mongo` `6.0.0` |
| **Frontend** | Vanilla HTML, CSS, and JavaScript (no build step, CSP-clean) |
| **Auth** | Local email/password (`bcryptjs`, 12 salt rounds) + optional Firebase RS256 token verification |
| **Testing & CI** | `node:test`, Supertest `7.0.0`, GitHub Actions (`.github/workflows/ci.yml`) |

### Built-in Security Controls

- **Sessions & Cookies:** Server-side MongoDB sessions (`sys.sid`) with `HttpOnly`, `SameSite=Lax`, and `secure: true` in production (`NODE_ENV=production`).
- **CSRF Protection:** Synchronizer token (`x-csrf-token`) validated with `crypto.timingSafeEqual` on all `POST`, `PUT`, and `DELETE` API routes.
- **Injection & Prototype Pollution Defense:** Mongoose `sanitizeFilter: true` plus deep request sanitization in [src/middleware.js](src/middleware.js).
- **HTTP Hardening:** `helmet` Content Security Policy (`scriptSrc`, `frameAncestors: ['none']`, `upgrade-insecure-requests` in production), `x-powered-by` disabled, zero inline scripts/handlers.
- **Abuse Prevention:** Per-IP rate limiting via `express-rate-limit` on `/api`, auth, chat, and contact endpoints.
- **Role Safety:** Admin users can only be created via CLI (`npm run create-admin`); roles can never be escalated via the web API.

---

## Quick Start (Local Development)

### Prerequisites

- **Node.js** `20.19.0` or newer (Node 22 recommended)
- **MongoDB** (local instance or a free MongoDB Atlas cluster)

### Setup Steps

1. **Install dependencies:**
   ```bash
   npm ci
   ```

2. **Create your `.env` file:**
   - **Windows (PowerShell):**
     ```powershell
     Copy-Item .env.example .env
     ```
   - **macOS / Linux:**
     ```bash
     cp .env.example .env
     ```

3. **Generate a `SESSION_SECRET` (32+ characters) and edit `.env`:**
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Set `MONGODB_URI` and `SESSION_SECRET` in `.env`. Optional `AI_*` and `FIREBASE_*` values can stay blank.

4. **Seed the 25 schemes and create an admin account:**
   ```bash
   npm run seed
   npm run create-admin -- you@example.com "Your Name"
   ```
   *(Optional: pass `npm run seed -- --demo` to create a sample user `demo@example.com` / `Demo@1234`, or `-- --force` to overwrite seeded schemes.)*

5. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open <http://localhost:3000>.

---

## Environment Variables

All environment options are defined in [.env.example](.env.example) and validated on startup in [src/config.js](src/config.js).

| Variable | Required | Default / Notes |
|---|---|---|
| `PORT` | No | `3000` (must be `1`–`65535`; injected automatically by AWS App Runner) |
| `NODE_ENV` | Prod: Yes | `development` locally, `production` when deployed |
| `MONGODB_URI` | Prod: Yes | Local URI in dev; MongoDB Atlas SRV URI required in production |
| `SESSION_SECRET` | Prod: Yes | **32+ characters** required when `NODE_ENV=production` |
| `AI_PROVIDER` | No | Leave blank for template mode, or set `gemini` |
| `AI_API_KEY` | If `AI_PROVIDER=gemini` | Google Gemini API key (sent in `x-goog-api-key` header) |
| `AI_MODEL` | If `AI_PROVIDER=gemini` | Gemini model ID (e.g., `gemini-2.5-flash`) |
| `AI_TIMEOUT_MS` | No | `15000` (clamped `1000`–`60000`) |
| `AI_DAILY_LIMIT_PER_USER` | No | `20` (clamped `1`–`1000`) |
| `FIREBASE_API_KEY` | No | Public Firebase Web API key (all 3 `FIREBASE_*` vars required together) |
| `FIREBASE_AUTH_DOMAIN` | No | `<project-id>.firebaseapp.com` |
| `FIREBASE_PROJECT_ID` | No | Firebase project ID |
| `MONGODB_URI_TEST` | For `test:api` | Test database URI (DB name **must** contain `"test"`; dropped before tests) |

---

## NPM Scripts & Testing

| Command | Description |
|---|---|
| `npm start` | Run the production server (`node src/server.js`) |
| `npm run dev` | Run with watch mode for local development |
| `npm run seed` | Insert missing schemes from `data/schemes.seed.json` |
| `npm run create-admin -- <email> "<name>"` | Create or promote an admin user via CLI |
| `npm test` | Run **79 unit tests** across 6 test files (no MongoDB required) |
| `npm run test:api` | Run **30 API integration tests** (requires MongoDB via `MONGODB_URI_TEST`) |

> [!WARNING]
> `npm run test:api` drops the database specified in `MONGODB_URI_TEST` before running. Never point `MONGODB_URI_TEST` at production or development data.

---

## Project Structure

```text
.
├── .github/workflows/ci.yml   # GitHub Actions CI (Node 22, npm test, npm audit)
├── apprunner.yaml             # AWS App Runner build & runtime configuration
├── data/
│   ├── schemes.seed.json      # 25 seeded Central Government schemes
│   ├── research-template.md   # Template for documenting new scheme sources
│   └── verification-checklist.md
├── docs/
│   ├── API.md                 # Complete REST API & DTO reference
│   └── AWS_DEPLOYMENT.md      # Step-by-step AWS deployment & operations guide
├── public/                    # Static HTML pages, CSS, client JS
├── scripts/
│   ├── seed.js                # Database seed script
│   └── create-admin.js        # CLI-only admin creation tool
├── src/
│   ├── app.js                 # Express app, Helmet CSP, /api/health, middleware chain
│   ├── config.js              # Environment validation (fails fast in production)
│   ├── db.js                  # MongoDB connection & connect-mongo session configuration
│   ├── lists.js               # Controlled vocabularies (synced with public/js/core.js)
│   ├── middleware.js          # Sanitization, CSRF, auth guards, rate limiters, error handler
│   ├── models.js              # Mongoose schemas & append-only VerificationLog
│   ├── server.js              # Entry point & graceful shutdown
│   ├── utils.js               # Validators, DTO mappers, helpers
│   ├── routes/                # admin.js, auth.js, chat.js, schemes.js
│   └── services/              # ai.js, chatbot.js, eligibility.js, firebase.js
└── tests/                     # 79 unit tests + 30 API integration tests
```

---

## Deployment

Ready to deploy to AWS? Follow the full step-by-step guide in [docs/AWS_DEPLOYMENT.md](docs/AWS_DEPLOYMENT.md), which covers:
- **Recommended path:** **AWS App Runner** (using [apprunner.yaml](apprunner.yaml) or Console setup) + **MongoDB Atlas** + **SSM Parameter Store / Secrets Manager**
- **Free-Tier alternative:** **Amazon EC2 + PM2 + Nginx + Let's Encrypt HTTPS**
- Production seeding, admin creation, health check verification, and scaling notes.

---

## Current Limitations & Roadmap

- **Scope:** Covers Central Government schemes only (state-specific schemes are not yet included).
- **Human Verification:** Seeded scheme records start as `under_review` / `needs_verification` until verified by an admin against official ministry sources.
- **Single-Instance Scaling:** `express-rate-limit` and `DailyQuota` (`src/services/ai.js`) use in-memory stores; back them with Redis (e.g., Amazon ElastiCache) before horizontal scaling.
- **Planned Enhancements:** Full human verification of all 25 schemes, State Government scheme support, email deadline alerts, and MongoDB-backed API tests in CI.

---

## Documentation & License

- [API Reference](docs/API.md)
- [AWS Deployment Guide](docs/AWS_DEPLOYMENT.md)
- [Environment Template](.env.example)
- [MIT License](LICENSE)
