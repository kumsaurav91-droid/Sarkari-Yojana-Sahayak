# Sarkari Yojana Sahayak (सरकारी योजना सहायक)

> **Personalised Central Government scheme discovery platform** built as a B.Tech CSE major project.
>
> **Core principle:** *Rules decide eligibility. AI only explains.*

Sarkari Yojana Sahayak helps students, job seekers, entrepreneurs, women, farmers, and families discover relevant Indian Central Government schemes, check their eligibility transparently one criterion at a time, get ranked recommendations, and ask questions in **English, Hindi, or Hinglish**.

The application works completely out of the box without any AI API key (falling back to grounded template answers). An optional Gemini adapter can be enabled to phrase explanations in natural language while keeping all eligibility decisions and links strictly deterministic.

---

## Table of Contents

- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Folder Structure](#folder-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [Eligibility Engine & Ranking](#eligibility-engine--ranking)
- [AI & Chatbot Design](#ai--chatbot-design)
- [API Overview](#api-overview)
- [Security Features](#security-features)
- [Testing](#testing)
- [Data Verification & Before Publishing](#data-verification--before-publishing)
- [License & Disclaimer](#license--disclaimer)

---

## Key Features

- **Scheme Discovery (25 Central Schemes)** across 5 categories (5 schemes each):
  - Education and scholarships
  - Employment and business
  - Financial inclusion and security
  - Women and health
  - Agriculture and housing
- **Search & Filtering** by keyword, category, and target group, with official links, required documents, application steps, helplines, and FAQs.
- **Explainable Rule-Based Eligibility Engine** evaluating criteria step-by-step (`MATCHED`, `NOT_MET`, `UNKNOWN`) with clear overall verdicts (`MATCHED`, `NOT_MET`, `MORE_INFO`, `UNABLE`).
- **Ranked Recommendations** combining relevance, eligibility, and record completeness—never recommending schemes where mandatory criteria are not met.
- **Grounded Multilingual Chatbot** supporting **English, Hindi (Devanagari), and Hinglish**, with safe fallback to deterministic templates when AI is disabled, unavailable, or over quota.
- **User Accounts & Privacy** with registration/login, editable profile, saved schemes, private eligibility & recommendation history, and self-service account deletion.
- **Admin Panel** with role-based access, scheme creation/editing, publish/unpublish controls (no hard deletes), append-only verification audit log, review queue, user activation toggles, and contact message inbox.
- **19 Static Front-End Pages** including legal/trust pages (Terms, Privacy Policy, Disclaimer, Data Policy, FAQ, How It Works, Contact, and About).

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Runtime** | Node.js `>=18` |
| **Backend** | Express `4`, Helmet, `express-session`, `express-rate-limit` |
| **Database** | MongoDB with Mongoose `8` & `connect-mongo` session store |
| **Auth & Security** | `bcryptjs`, HttpOnly/SameSite cookies, CSRF tokens, NoSQL injection sanitization |
| **Frontend** | Vanilla HTML5, CSS3 (single stylesheet), ES6 JavaScript (no framework build step) |
| **Optional AI** | Google Gemini REST API via isolated adapter ([`src/services/ai.js`](src/services/ai.js)) |
| **Testing** | Node.js built-in test runner (`node:test`) + Supertest |

---

## Architecture

```mermaid
flowchart LR
  Browser["Browser (19 HTML Pages + Vanilla JS)"] -->|"HTTP + x-csrf-token + Cookie"| App["Express App (src/app.js)"]
  App --> MW["Middleware: Helmet CSP, Sanitize, Rate Limit, Session, CSRF"]
  MW --> Routes["Routes: auth · schemes · chat · admin"]
  Routes --> Eligibility["Eligibility & Ranking Engine (src/services/eligibility.js)"]
  Routes --> Chatbot["Grounded Chatbot (src/services/chatbot.js)"]
  Chatbot -->|"Optional + validated"| AI["AI Adapter (src/services/ai.js)"]
  Routes --> Mongo[("MongoDB via Mongoose (6 models + sessions)")]
```

### Mongoose Models (`src/models.js`)

| Model | Purpose |
|---|---|
| `User` | Account credentials (`passwordHash`), role (`user` / `admin`), embedded profile, saved scheme IDs |
| `Scheme` | Scheme metadata, official URL/references, embedded `eligibilityRules`, verification status & next review date |
| `EligibilityCheck` | Private per-user eligibility check history with snapshot of rules/profile used |
| `RecommendationHistory` | Private per-user recommendation runs (stores short intent summary, not full chat text) |
| `VerificationLog` | Append-only admin audit trail for scheme creation, edits, verifications, and status changes |
| `Message` | Contact form submissions (`general`, `error`, `suggest`, `privacy`, `grievance`, `partner`) |

---

## Folder Structure

```text
sarkari-yojana-sahayak/
├─ src/
│  ├─ server.js                # Connects to MongoDB and starts the HTTP server
│  ├─ app.js                   # Express app, Helmet CSP, static assets, middleware, routes
│  ├─ config.js                # Loads & validates environment variables
│  ├─ db.js                    # MongoDB connection (sanitizeFilter) & Mongo-backed sessions
│  ├─ lists.js                 # Controlled vocabularies shared with front end
│  ├─ models.js                # All 6 Mongoose schemas and indexes
│  ├─ middleware.js            # Sanitisation, CSRF, auth/admin guards, rate limits, error handler
│  ├─ utils.js                 # Input validators, DTOs (browser JSON), helpers
│  ├─ routes/
│  │  ├─ auth.js               # Register, login, logout, profile, account deletion
│  │  ├─ schemes.js            # Scheme list/detail, eligibility check, save/unsave, recommendations, history
│  │  ├─ chat.js               # Grounded chatbot & contact form
│  │  └─ admin.js              # Admin summary, scheme CRUD/publish, review queue, users, messages, logs
│  └─ services/
│     ├─ eligibility.js        # Deterministic rule evaluator + internal ranking scorer
│     ├─ chatbot.js            # Intent/language detection, template answers, AI output validation
│     └─ ai.js                 # Vendor-isolated AI provider (Gemini) + retry + daily quota
├─ public/
│  ├─ *.html                   # 19 pages (index, schemes, scheme, eligibility, recommendations, chat, account, admin, legal pages, etc.)
│  ├─ css/style.css            # Single stylesheet
│  ├─ img/                     # logo.svg + category banners
│  └─ js/
│     ├─ config.js             # Site / operator contact details (updates footer, legal & contact pages)
│     ├─ core.js               # Shared constants & API client
│     ├─ ui.js                 # Reusable UI components, layout & chat widget
│     └─ pages/                # Page-specific scripts (home, schemes, scheme, eligibility, chat, auth, account, admin, contact, info)
├─ scripts/
│  ├─ seed.js                  # Seeds 25 Central schemes (supports --force and --demo)
│  └─ create-admin.js          # CLI-only admin account creation/promotion
├─ data/
│  ├─ schemes.seed.json        # 25 Central Government scheme records
│  ├─ research-template.md     # Template for researching & adding new schemes
│  └─ verification-checklist.md# Checklist for verifying scheme data against official portals
├─ tests/
│  ├─ *.test.js                # 73 unit tests (no database required)
│  ├─ helpers.js               # Test helpers
│  └─ api/routes.test.js       # Integration tests with Supertest + MongoDB
├─ docs/
│  ├─ API.md                   # Complete REST API reference
│  └─ DEMO_AND_VIVA.md         # Demo walkthrough & viva preparation notes
├─ .env.example                # Environment variable template (safe to commit)
├─ .gitignore
└─ package.json
```

---

## Getting Started

### Prerequisites

- **Node.js 18+**
- **MongoDB** (local instance or a free MongoDB Atlas cluster)

### Installation & Setup

1. **Clone the repository and install dependencies:**
   ```bash
   git clone https://github.com/kumsaurav91-droid/Sarkari-Yojana-Sahayak.git
   cd Sarkari-Yojana-Sahayak
   npm install
   ```

2. **Create your environment file:**
   - **macOS / Linux / Git Bash:**
     ```bash
     cp .env.example .env
     ```
   - **Windows PowerShell:**
     ```powershell
     Copy-Item .env.example .env
     ```
   Open `.env` and set `MONGODB_URI` and a strong random `SESSION_SECRET` (you can generate one with):
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. **Seed the database with the 25 schemes:**
   ```bash
   npm run seed
   ```
   Optional flags:
   - Add a demo user (`demo@example.com` / `Demo@1234`):
     ```bash
     npm run seed -- --demo
     ```
   - Overwrite existing seeded schemes (note: overwrites admin edits on seeded records):
     ```bash
     npm run seed -- --force
     ```

4. **Create an admin account (optional, CLI-only):**
   ```bash
   npm run create-admin -- you@example.com "Your Name"
   ```
   The web interface cannot create or promote admin accounts.

5. **Run the server:**
   ```bash
   npm run dev
   ```
   Open **http://localhost:3000** in your browser.

---

## Environment Variables

Copy `.env.example` to `.env` and configure as needed. Never commit `.env`.

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Port for the HTTP server |
| `NODE_ENV` | `development` | Set to `production` when deployed behind HTTPS |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/sarkari_yojana` | Primary MongoDB connection string |
| `MONGODB_URI_TEST` | `mongodb://127.0.0.1:27017/sarkari_yojana_test` | Test DB used by `npm run test:api` (must contain `test`; **dropped on every run**) |
| `SESSION_SECRET` | `change-me-locally` | Secret for signing sessions (required to be changed in production) |
| `AI_PROVIDER` | *(empty)* | Set to `gemini` to enable optional AI phrasing; leave empty for template answers |
| `AI_API_KEY` | *(empty)* | API key for the chosen AI provider |
| `AI_MODEL` | *(empty)* | Model ID for the provider (verify current model IDs in provider docs) |
| `AI_TIMEOUT_MS` | `15000` | Timeout in ms for AI requests |
| `AI_DAILY_LIMIT_PER_USER` | `20` | Per-user daily cap for AI calls |

---

## Available Scripts

| Command | Description |
|---|---|
| `npm start` | Start the server (`node src/server.js`) |
| `npm run dev` | Start with auto-restart on file changes (`node --watch src/server.js`) |
| `npm run seed` | Insert missing schemes from `data/schemes.seed.json` (`--demo`, `--force`) |
| `npm run create-admin -- <email> "<name>"` | Create or promote an admin user from the CLI |
| `npm test` | Run all 73 unit tests (no database needed) |
| `npm run test:api` | Run Supertest + MongoDB API integration tests against `MONGODB_URI_TEST` |

---

## Eligibility Engine & Ranking

Implemented in [`src/services/eligibility.js`](src/services/eligibility.js) with zero AI/ML involvement:

- **Supported criterion keys:** `age`, `state`, `educationLevel`, `occupation`, `annualFamilyIncome`, `gender`, `note`
- **Supported operators:** `EQ`, `IN`, `NOT_IN`, `LTE`, `GTE`, `BETWEEN`, `NOTE`
- **Per-criterion status:** `MATCHED`, `NOT_MET`, or `UNKNOWN` (missing values are never treated as "no")
- **Overall precedence:** `UNABLE` (incomplete/unverified rules) → `NOT_MET` → `MORE_INFO` → `MATCHED`
- **Internal ranking score (0–100, never shown as a percentage):**
  - Relevance: `0–40`
  - Eligibility: `0–40`
  - Record completeness & freshness: `0–20`
- **Recommendation labels:**
  - `Strong potential match` (only when `MATCHED`, `verified`, not overdue, and score ≥ 70)
  - `Potential match requiring additional information`
  - `Lower-priority alternative`
  - `Criteria not met` (excluded from recommendations)

---

## AI & Chatbot Design

- **Grounded & safe by default:** Without `AI_PROVIDER`, `AI_API_KEY`, and `AI_MODEL`, the chatbot responds cleanly using verified scheme data and templates.
- **Vendor isolation:** Only [`src/services/ai.js`](src/services/ai.js) communicates with an external AI vendor (currently Google Gemini via HTTPS with the API key in headers, never URLs).
- **Output validation:** Unknown URLs are stripped and overclaiming responses are rejected in favor of the template fallback.
- **Resilience:** Retries once on transient errors (never on auth errors), enforces timeouts, and enforces a per-user daily quota (`AI_DAILY_LIMIT_PER_USER`).

---

## API Overview

Full documentation is available in [`docs/API.md`](docs/API.md). All `POST`, `PUT`, and `DELETE` requests require the `x-csrf-token` header obtained from `GET /api/bootstrap`.

- **Public:** `GET /api/bootstrap`, `GET /api/schemes`, `GET /api/schemes/:id`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/eligibility/check/:id`, `POST /api/chat`, `POST /api/contact`
- **Authenticated User:** `PUT /api/profile`, `POST /api/schemes/:id/save`, `POST /api/schemes/:id/unsave`, `POST /api/recommendations`, `GET /api/history/eligibility`, `GET /api/history/recommendations`, `DELETE /api/account`
- **Admin Only:** `/api/admin/summary`, `/api/admin/schemes`, `/api/admin/schemes/:id/publish`, `/api/admin/review-queue`, `/api/admin/users`, `/api/admin/messages`, `/api/admin/logs`

---

## Security Features

- Password hashing with `bcryptjs` (cost factor 12)
- Server-side sessions stored in MongoDB (`HttpOnly`, `SameSite=Lax`, `Secure` in production)
- CSRF token verification on all state-changing `/api` requests
- NoSQL injection mitigation (`sanitizeFilter` + request sanitization middleware)
- Helmet security headers with strict Content Security Policy (CSP) — no inline scripts or handlers
- Server-side role checks on all admin endpoints; roles cannot be modified via the API
- Rate limiting on API routes and generic production error handling
- Users can only access and delete their own history/profile data
- DTO projections ensure `passwordHash` and internal fields are never returned

---

## Testing

Run unit tests (no MongoDB required):
```bash
npm test
```
Covers 73 tests across eligibility rules, boundary ages, ranking labels, chatbot language/intent detection, AI fallback & validation, seed data integrity, HTML/JS asset checks (no inline handlers), client/server vocabulary sync, and security helpers.

Run API integration tests (requires MongoDB running):
```bash
npm run test:api
```
Uses Supertest against the real Express app and `MONGODB_URI_TEST`, testing auth flows, password hashing, admin 401/403 guards, role tampering, cross-user isolation, NoSQL injection, CSRF, eligibility checks, recommendations, save/unsave, chat, rate limiting, contact, account deletion, and admin verification logs.

---

## Data Verification & Before Publishing

- The 25 seeded schemes start as `under_review` rather than `verified` so nothing claims unverified accuracy. Start with the 5 schemes in [`data/verification-checklist.md`](data/verification-checklist.md), verify against official portals, and mark them `verified` in **Admin → Edit scheme** (use [`data/research-template.md`](data/research-template.md) for adding more).
- Update operator/college/contact details in [`public/js/config.js`](public/js/config.js) — footer, legal, and contact pages update automatically.
- Fill `[bracketed]` placeholders in the legal pages and get them reviewed before public launch.
- Always run with `NODE_ENV=production`, HTTPS, and a strong `SESSION_SECRET` in production.

---

## License & Disclaimer

This project is an educational major project. Scheme information is provided for discovery and guidance only — always verify eligibility criteria, deadlines, and benefits on the official government portal before applying.
