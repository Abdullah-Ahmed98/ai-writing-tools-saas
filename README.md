# WriteWell — AI Writing Tools SaaS

A compact, premium AI writing platform built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, and **PostgreSQL (Neon or Docker)**.

It provides three core tools in a clean workspace:
1. **AI Content Writer** — structured content powered by Anthropic Claude.
2. **Plagiarism Checker** — real scans via Copyleaks (with simulated development mode).
3. **AI Text Rephraser** — rewriting text while preserving key facts and meaning.

Plus a secure **Admin API Connection Center** (`/admin/settings/api`) where administrators can enter API keys, test connections, save credentials securely with AES-256-GCM encryption, and select models without modifying source code or `.env` files.

---

## Features

- **Compact Premium UI**: Neutral design system with full light and dark mode support (persisted via `localStorage` and system preference detection).
- **Dialog-Style Workspace**: Switch seamlessly between Write, Check, and Rephrase without losing drafts.
- **Secure Admin API Center**: Encrypted credential storage at rest, masked display, live connection tests (`GET /v1/models` for Claude, authentication for Copyleaks), rotation, and safe disconnect.
- **Usage Limits & Quotas**: Per-user daily limits for guests and signed-in users.
- **SEO & Organic Growth**: Unique page titles, meta descriptions, semantic HTML, sitemap, robots.txt, and a draft-managed blog structure.
- **History & Privacy**: Authenticated users can view and delete their writing and scan history.

---

## Prerequisites (Windows)

- **Node.js** (v18+ recommended)
- **PostgreSQL** (Neon cloud database or local Docker container)

---

## Setup & Running Locally

1. **Clone or open project folder**
   ```powershell
   cd "F:\COMPLETE AI WRITING TOOLS SAAS"
   ```

2. **Install dependencies**
   ```powershell
   npm install
   ```

3. **Configure environment variables**
   Copy `.env.example` to `.env`:
   ```powershell
   copy .env.example .env
   ```
   Fill in your PostgreSQL connection string (`DATABASE_URL`).
   Generate secure secrets for `SESSION_SECRET` and `ENCRYPTION_KEY`:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Paste the generated hex strings into `.env`.

4. **Initialize Database**
   Apply the schema (idempotent — safe to re-run) and seed default limits:
   ```powershell
   npm run migrate
   npm run seed
   ```

5. **Create Administrator Account**
   Creates the first admin. Run it yourself in an interactive terminal (it prompts for email + password):
   ```powershell
   npm run bootstrap:admin
   ```
   There is no default admin and no public route that grants admin rights.

6. **Start Development Server**
   ```powershell
   npm run dev
   ```
   Open `http://localhost:3001`.

---

## Two interfaces

The app is split into two independent shells via Next.js route groups. Route groups
do not affect URLs — `/admin/settings/api` is still `/admin/settings/api`.

| | Public site — `src/app/(site)/` | Admin console — `src/app/(admin)/` |
| --- | --- | --- |
| Shell | `components/header.tsx` + `components/footer.tsx` | `components/admin-shell.tsx` |
| Nav | Write · Plagiarism · Rephrase · Pricing | Overview · API Connections · View site |
| Routes | `/`, `/ai-content-writer`, `/plagiarism-checker`, `/ai-rephraser`, `/pricing`, `/about`, `/contact`, `/privacy`, `/terms`, `/blog`, `/login`, `/dashboard/*` | `/admin`, `/admin/settings/api` |
| Indexing | indexable (except `/dashboard`, `/login`) | `noindex, nofollow` + disallowed in `robots.txt` |
| Access | public | administrators only |

The two never share navigation: the public site renders no admin chrome, and the admin
console renders no marketing header or footer.

**Authorization is enforced twice, and only the server side is authoritative:**
1. `AdminShell` hides console chrome from signed-out/non-admin visitors (UX only).
2. Every `/api/admin/*` handler calls `requireAdmin()` and returns 403 otherwise (the real gate).

---

## Connecting Providers (API keys)

API keys are **never** stored in `.env` and never sent to the browser. They are entered
through the admin UI and encrypted at rest with AES-256-GCM (`ENCRYPTION_KEY`).

1. Sign in as the administrator.
2. Open **`/admin/settings/api`**.
3. **Claude (Anthropic)** — paste an API key from <https://console.anthropic.com>, click
   **Test Connection** (calls `GET /v1/models`), pick a model, then **Save and Connect**.
   The key is only saved if verification succeeds, so a working key is never overwritten
   by an unverified one.
4. **Copyleaks** — enter the account email + API key, click **Test Authentication**.
   This validates authentication only; it does **not** run a paid scan.
5. Until Claude is connected, the writer and rephraser return an actionable
   "not configured" message. Until Copyleaks is connected, the checker runs in a clearly
   labelled **mock/development** mode and marks every result as simulated.

---

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run migrate` | Apply `db/schema.sql` |
| `npm run seed` | Seed default limits and provider settings |
| `npm run bootstrap:admin` | Create the first administrator |
| `npm test` | Crypto + password unit tests (`node --test`) |
| `npm run typecheck` | TypeScript check |

---

## Production Build

```powershell
npm run build
npm start
```
