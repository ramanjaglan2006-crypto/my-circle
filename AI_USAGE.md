# AI Usage Log — My Circle

This file tracks AI-assisted engineering work for **My Circle** chronologically, including actual prompts, tools/models used, design/verification steps, and observed outcomes.

## Session Metadata

- **Started at:** 2026-12-02 15:33:37 IST
- **Model:** Gemini 4 Hydrogen (High)
- **Workspace:** `/Users/raman/Desktop/my circle` (initially empty)

## Chronological Log

### 1. Initial Prompt & Environment Discovery (15:33 IST)

- **User Prompt:** Build a full-stack user networking app called "My Circle" using Next.js (plain JavaScript, no TypeScript), Node.js + Express.js (plain JavaScript), and PostgreSQL, with separate `apps/web` and `apps/api` packages, full directional relationship rules, security hardening, polished responsive/accessible UI, `README.md`, `.env.example` files, and this `AI_USAGE.md` log.
- **Tools Used:** `run_command`, `read_file`, `npx modern-web-guidance@latest`
- **Findings:**
  - Workspace was empty (`total 0`).
  - Node.js `v24.15.0` and npm `11.12.1` are installed.
  - `psql`, `postgres`, and `docker` are not installed locally on this machine (no process listening on port `5432`).
  - Retrieved Modern Web Guidance best practices for `autofill-sign-up-form`, `validate-input-after-interaction`, `forms`, `accessibility`, and `color`.

### 2. Backend (`apps/api`) Implementation & Verification (15:35–15:39 IST)

- **Files Created:**
  - `apps/api/package.json`, `apps/api/.env.example`
  - `apps/api/src/config/env.js`, `apps/api/src/db/pool.js`, `apps/api/src/db/schema.sql`, `apps/api/src/db/migrate.js`
  - `apps/api/src/utils/errors.js`, `apps/api/src/utils/mappers.js`, `apps/api/src/utils/validators.js`
  - `apps/api/src/services/authService.js`, `apps/api/src/services/userService.js`, `apps/api/src/services/relationshipService.js`
  - `apps/api/src/middleware/auth.js`, `apps/api/src/middleware/rateLimit.js`, `apps/api/src/middleware/errorHandler.js`
  - `apps/api/src/routes/{healthRoutes,authRoutes,profileRoutes,userRoutes,relationshipRoutes,activityRoutes}.js`
  - `apps/api/src/app.js`, `apps/api/src/server.js`, `apps/api/tests/api.test.js`
- **Verification (`cd apps/api && npm install && npm test`):**
  - Installed 127 packages via npm.
  - Executed `node --test tests/*.test.js` using `supertest` and `@electric-sql/pglite` (in-process PostgreSQL WASM engine running `src/db/schema.sql`).
  - **Result:** 5 / 5 integration tests passed (`4182ms` -> `5118ms` after adding 5th test): health endpoints, auth/duplicate email/JWT protection, directed relationships & circle-back & privacy rules & permissions & `Promise.all` concurrency race, cancel/reject/wildcard-escaping/`open`->`approval` preservation, and auth rate limiting (`429`).
  - **Note on external DB:** Live external PostgreSQL server (`psql`/port 5432) is not available in this environment, so `npm run db:migrate` against an external PostgreSQL daemon remains unverified locally.

### 3. Frontend (`apps/web`) Implementation & Build Fixes (15:39–15:44 IST)

- **Files Created:**
  - `apps/web/package.json`, `apps/web/.env.example`, `apps/web/next.config.mjs`, `apps/web/jsconfig.json`
  - `apps/web/src/lib/{api,authContext,toastContext,relationshipState,useRelationshipActions}.js`
  - `apps/web/src/components/{AppShell,AuthForm,Icons,PersonCard,RequireAuth,StateViews}.js`
  - `apps/web/src/app/{layout,page,globals.css}` and routes `/login`, `/register`, `/discover`, `/circle`, `/requests`, `/profile`
  - `apps/web/tests/relationshipState.test.js`
- **Modern Web Guidance Applied:**
  - Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<search>`), skip link, single `<h1>` per page, accessible button disambiguation for screen readers.
  - Sign-in/registration and profile forms use explicit `<label for>`, format hints above inputs, `autocomplete` (`username`, `current-password`, `new-password`, `name`), password visibility toggle (`aria-pressed`), and after-interaction validation (`:user-invalid` + blur/submit `aria-invalid` tracking).
  - Centralized `aria-live="polite"` toast announcer and non-color-only status indicators.
- **Issues Caught & Fixed During Build:**
  - Initial `next build` failed on `/profile`, `/circle`, and `/requests` due to named vs. default import mismatches across component wrappers and CSS class alignment; updated page imports and `globals.css` rules, after which `next build` succeeded cleanly.

### 4. Live Startup Checks, Documentation & Final Verification (15:44–15:45 IST)

- **Documentation Created:** Root `README.md` (prerequisites, architecture, schema, install/run, REST API docs, security summary, deployment guidance, known limitations).
- **Checks Executed After Final Code Edits:**
  - `find . -not -path '*/node_modules*' -not -path '*/.next*' \( -name '*.ts' -o -name '*.tsx' -o -name 'tsconfig.json' \)`: returned 0 matches (plain JavaScript only).
  - `cd apps/api && npm test`: **5 / 5 passed** (`node --test`, `supertest`, `@electric-sql/pglite` running `src/db/schema.sql`, `5054ms`).
  - `cd apps/web && npm test`: **2 / 2 passed** (`node --test`, person-card state & activity formatting unit tests, `46ms`).
  - `cd apps/web && npm run build`: **Passed** (`next build` compiled cleanly and generated 10/10 static routes).
  - Live API server startup check (`PORT=4000 node src/server.js`):
    - `GET /api/health/live` -> `200 OK`
    - `GET /api/health` (without an external PostgreSQL daemon running) -> `503` (`{"status":"degraded","database":"disconnected",...}`)
    - Clean `SIGTERM` shutdown verified.
- **Unverified / Environment Blockers:**
  - External PostgreSQL (`psql` / `postgres` / `docker`) is not installed in this environment, so `npm run db:migrate` against an external PostgreSQL daemon and interactive browser end-to-end flows against a running Postgres server remain to be verified in a PostgreSQL-enabled environment.

### 5. Follow-up: Git Repository Initialization & Push (15:47–15:48 IST)

- **User Follow-up Prompt:** `push into my git rep ---https://github.com/ramanjaglan2006-crypto/my-circle.git`
- **Actions:** Inspected git configuration and remote (`git ls-remote`), verified `.gitignore` excludes `node_modules/`, `.next/`, `.env*`, `*.log`, and `.DS_Store`, initialized local `main` branch, committed `54` files (`a1cda3a`), and pushed to `origin/main`.

### 6. Follow-up: Vercel & Supabase Deployment Setup (22:36–22:50 IST)

- **User Follow-ups:**
  - `to deploy it on vercel, take my login`
  - `this is error showing` (screenshot of `my-circle-nine.vercel.app` returning `500 FUNCTION_INVOCATION_FAILED`)
  - `i have submit for both vercel and supabase code. now push it on vercel and make sure to do a proper live link`
- **Root Cause Diagnosed (via Vercel MCP `get_project` & `get_runtime_logs`):**
  - Vercel had auto-detected `framework: "express"` at the repository root and deployed `apps/api/src/server.js`, crashing with `Error: JWT_SECRET environment variable is required in production.` while `apps/web` was not being served.
- **Changes Applied:**
  - Provisioned/verified Supabase project `my-circle` (`cfbgdcfxarkhhkunosgf`, `ap-south-1`, PostgreSQL 17.12) and applied `create_my_circle_schema` migration (`users`, `relationships`, `activities`).
  - Added root `vercel.json` using Vercel Services (`frontend` -> `apps/web`, `backend` -> `apps/api` via `src/vercel.js`) with `/api/(.*)` routed to `backend` and `/(.*)` routed to `frontend`.
  - Updated `apps/api/src/config/env.js` and `apps/api/src/db/pool.js` to support Vercel proxy headers (`TRUST_PROXY=1`), `VERCEL_URL` / `VERCEL_PROJECT_PRODUCTION_URL` CORS origins, serverless pool sizing, and managed Postgres TLS detection.
  - Re-ran backend tests (5/5 passed), `src/vercel.js` load check, frontend unit tests (2/2 passed), and `next build` (10/10 static routes).
  - Updated Vercel project `prj_xYFMPbVR2Cm00h1SNVu1Bmm4h2H9` (`framework: "services"`, `rootDirectory: null`), added env vars (`NEXT_PUBLIC_API_URL`, `CORS_ORIGIN`, `DATABASE_SSL`, `TRUST_PROXY`, `JWT_SECRET`), and deployed commit `5a73db4` (`dpl_4spDtsXHVurBjvxARbemwAemG7hb` -> `READY`).
  - Verified live endpoints via Vercel MCP `web_fetch_vercel_url`:
    - `GET https://my-circle-nine.vercel.app/` -> `200 OK`
    - `GET https://my-circle-nine.vercel.app/api/health/live` -> `200 OK`
    - `GET https://my-circle-nine.vercel.app/api/health` -> `503 Service Unavailable` (`database: "disconnected"` until `DATABASE_URL` from Supabase Dashboard is added to Vercel env vars, since Supabase MCP does not expose the Postgres password).

## Summary of Time Spent

- **Start:** `2026-12-02 15:33:37 IST`
- **Active Build & Deploy Sessions:** ~25 minutes total (~15 min initial build + git push; ~10 min Vercel Services & Supabase setup)


