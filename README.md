# My Circle

**My Circle** is an intentional user networking application where relationships are **directional** and **privacy-aware**. Users can register, customize their profile, choose how others can add them (`open` vs. `approval`), discover people by name, bio, or location, manage active incoming and outgoing circles separately, handle pending requests, and review recent relationship activity.

## Architecture

This repository contains two independent plain-JavaScript packages:

- `apps/api`: Node.js + Express.js REST API backed by PostgreSQL (`pg`).
- `apps/web`: Next.js (App Router) frontend in plain JavaScript.

```text
my-circle/
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── config/        # Environment loading & validation
│   │   │   ├── db/            # PostgreSQL pool, schema.sql, migrate.js
│   │   │   ├── middleware/    # JWT auth, rate limiters, safe error handler
│   │   │   ├── routes/        # Health, auth, profile, users, relationships, activities
│   │   │   ├── services/      # Transactional business logic & parameterized SQL
│   │   │   └── utils/         # Zod validators, mappers, AppError helpers
│   │   ├── tests/             # Integration tests (node:test + supertest + PGlite)
│   │   ├── .env.example
│   │   └── package.json
│   └── web/
│       ├── src/
│       │   ├── app/           # App Router pages (/, /login, /register, /discover, /circle, /requests, /profile)
│       │   ├── components/    # AppShell, AuthForm, PersonCard, RequireAuth, StateViews, Icons
│       │   └── lib/           # API client, AuthContext, ToastContext, relationshipState helpers
│       ├── tests/             # Unit tests for person card state & activity formatting
│       ├── .env.example
│       └── package.json
├── AI_USAGE.md
└── README.md
```

---

## Prerequisites

- **Node.js** `>= 20.0.0` (verified with `v24.15.0`)
- **npm** `>= 10` (verified with `11.12.1`)
- **PostgreSQL** `>= 13` (uses built-in `gen_random_uuid()`)

---

## Environment Setup

1. Copy the environment templates and fill in real values (never commit `.env` files):

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

2. **`apps/api/.env`** variables:

| Variable | Description | Example / Default |
| --- | --- | --- |
| `PORT` | HTTP port for the Express API | `4000` |
| `NODE_ENV` | `development`, `test`, or `production` | `development` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/my_circle` |
| `DATABASE_SSL` | Set `true` if managed Postgres requires TLS | `false` |
| `CORS_ORIGIN` | Comma-separated allowed frontend origins | `http://localhost:3000` |
| `JWT_SECRET` | Secret for signing JWTs (required in `production`; `>= 32` chars) | *(generate random secret)* |
| `JWT_EXPIRES_IN` | Token expiration duration | `7d` |
| `TRUST_PROXY` | Proxy hops (`1` behind a single reverse proxy) | `0` |

3. **`apps/web/.env.local`** variables:

| Variable | Description | Example / Default |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Base URL of the Express API | `http://localhost:4000/api` |

---

## Database Setup & Schema

Create the PostgreSQL database (for example, `my_circle`) and apply `apps/api/src/db/schema.sql`:

```bash
createdb my_circle
cd apps/api
npm install
npm run db:migrate
```

Or run the SQL file directly with `psql`:

```bash
psql "$DATABASE_URL" -f apps/api/src/db/schema.sql
```

### Schema Highlights (`apps/api/src/db/schema.sql`)

- **`users`**: `id` (UUID PK), `email` (case-insensitive unique index on `LOWER(email)`), `password_hash`, `name`, `bio`, `location`, `privacy_setting` (`CHECK (privacy_setting IN ('open', 'approval'))`), timestamps.
- **`relationships`**: `id` (UUID PK), `requester_id` FK, `recipient_id` FK, `status` (`CHECK (status IN ('pending', 'active'))`), `CHECK (requester_id <> recipient_id)` (prevents self-relationships), `UNIQUE (requester_id, recipient_id)` (prevents duplicate directed links even under concurrent requests), and directional indexes on `(requester_id, status, updated_at DESC)` and `(recipient_id, status, updated_at DESC)`.
- **`activities`**: `id` (UUID PK), `actor_id` FK, `subject_id` FK, `action` (`added_to_circle`, `request_sent`, `request_accepted`, `request_rejected`, `request_cancelled`, `removed_from_circle`), `CHECK (actor_id <> subject_id)`.

---

## Install & Run Locally

### 1. Backend (`apps/api`)

```bash
cd apps/api
npm install
npm run db:migrate
npm run dev
```

The API listens on `http://localhost:4000` by default.

### 2. Frontend (`apps/web`)

In a second terminal:

```bash
cd apps/web
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Production Build & Start

```bash
# API
cd apps/api && NODE_ENV=production npm start

# Web
cd apps/web && npm run build && npm start
```

### Running Tests

```bash
# Backend integration tests (runs schema.sql against in-process PGlite PostgreSQL)
cd apps/api && npm test

# Frontend state & formatting unit tests
cd apps/web && npm test
```

---

## REST API Overview

Base path: `/api`

- **Authentication:** Private endpoints require `Authorization: Bearer <token>`.
- **Error Format:** All errors return a consistent JSON structure without stack traces or internal SQL details:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable explanation",
    "details": [{ "field": "email", "message": "Enter a valid email address." }]
  }
}
```

### Health

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health/live` | Public | Process liveness check (`200 { status: "ok", ... }`). |
| `GET` | `/api/health` | Public | Readiness check executing `SELECT 1` (`200` connected, `503` disconnected). |

### Authentication (Rate-Limited)

| Method | Path | Auth | Request Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | `{ name, email, password, bio?, location?, privacySetting? }` | `201 { token, user }` |
| `POST` | `/api/auth/login` | Public | `{ email, password }` | `200 { token, user }` |
| `GET` | `/api/auth/me` | Bearer | — | `200 { user }` |

### Profile

| Method | Path | Auth | Request Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/profile` | Bearer | — | `200 { user }` |
| `PATCH` | `/api/profile` | Bearer | `{ name?, bio?, location?, privacySetting? }` | `200 { user }` |

> Changing `privacySetting` (`open` or `approval`) applies only to future incoming additions and never alters existing `pending` or `active` relationships.

### Discovery

| Method | Path | Auth | Query / Params | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/users` | Bearer | `?q=&limit=24&offset=0` | `200 { users: [{ ...publicProfile, relationship: { outgoing, incoming } }], total, limit, offset }` |
| `GET` | `/api/users/:id` | Bearer | `:id` (UUID) | `200 { user: { ...publicProfile, relationship: { outgoing, incoming } } }` |

### Relationships

| Method | Path | Auth | Body / Params | Behavior & Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/relationships` | Bearer | — | `200 { counts: { activeOutgoing, activeIncoming, pendingOutgoing, pendingIncoming }, outgoingActive, incomingActive, outgoingPending, incomingPending }` |
| `POST` | `/api/relationships` | Bearer | `{ targetUserId }` | Creates directed link (`currentUser -> targetUserId`). Status is `active` if target is `open`, `pending` if `approval`. Uses transaction + `UNIQUE (requester_id, recipient_id)` (`409` on duplicates). `201 { relationship, message }` |
| `POST` | `/api/relationships/:id/accept` | Bearer | `:id` (UUID) | Intended recipient accepts `pending` request -> `active` (never creates reverse direction). `200 { relationship, message }` |
| `POST` | `/api/relationships/:id/reject` | Bearer | `:id` (UUID) | Intended recipient declines `pending` request -> deletes pending row. `200 { deletedId, message }` |
| `DELETE` | `/api/relationships/:id` | Bearer | `:id` (UUID) | Pending: only requester can cancel (`403` otherwise). Active: either participant can remove that single directed row without affecting the opposite direction. `200 { deletedId, message }` |

### Activity History

| Method | Path | Auth | Query | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/activities` | Bearer | `?limit=20` | `200 { activities: [{ id, action, role, counterparty: { id, name }, createdAt }] }` |

---

## Security & Business Rule Enforcement

- Passwords hashed with `bcryptjs` (cost factor 12); `password_hash` is never returned in API responses.
- Signed, expiring JWTs (`jsonwebtoken`); private routes verify token signature, expiration, issuer, and active account existence.
- Strict server-side input validation and length limits via `zod`.
- Parameterized PostgreSQL queries everywhere; `LIKE` wildcards (`%`, `_`, `\`) are escaped in user search.
- `helmet` security headers, `16kb` JSON body limit, env-driven `cors` origin allowlist, and rate limiting via `express-rate-limit` on `/api/auth/register` and `/api/auth/login` as well as `/api`.
- Database constraints (`CHECK (requester_id <> recipient_id)`, `UNIQUE (requester_id, recipient_id)`) and `BEGIN ... COMMIT` transactions with `FOR SHARE` / `FOR UPDATE` row locks prevent self-adds, duplicate links under simultaneous requests, and unauthorized state transitions.

---

## Deployment Guidance

### Option A: Single Vercel Project (Vercel Services, Beta) + Supabase PostgreSQL

The repository includes a root [vercel.json](vercel.json) configured for **Vercel Services** (`apps/web` frontend at `/*` and `apps/api/src/vercel.js` backend at `/api/*`):

1. **PostgreSQL (Supabase or managed Postgres):** Provision a PostgreSQL 13+ database and apply `apps/api/src/db/schema.sql` (e.g., via `npm run db:migrate` or Supabase migration).
2. **Vercel Project Settings:**
   - Leave **Root Directory** at the repository root (`.`) and set **Framework Preset** to **Services** (or let `vercel.json` configure it).
   - Set environment variables:
     - `DATABASE_URL` (use the IPv4 Session/Transaction pooler connection string when connecting from Vercel Functions to Supabase)
     - `DATABASE_SSL=true`
     - `JWT_SECRET` (at least 32 random characters)
     - `CORS_ORIGIN=https://<your-vercel-domain>`
     - `NEXT_PUBLIC_API_URL=/api`
     - `TRUST_PROXY=1`

### Option B: Separate Hosting for Frontend and Backend

1. **PostgreSQL:** Provision a managed PostgreSQL 13+ database and run `npm run db:migrate` from `apps/api` with `DATABASE_URL` set.
2. **Backend (`apps/api`):** Deploy to Node hosting (Render, Railway, Fly.io, etc.) with `NODE_ENV=production`, a strong `JWT_SECRET` (`>= 32` chars), `DATABASE_URL`, `DATABASE_SSL=true` (if required by your provider), `CORS_ORIGIN` set to your deployed frontend origin, and `TRUST_PROXY=1` if behind a reverse proxy.
3. **Frontend (`apps/web`):** Deploy to Vercel (with Root Directory set to `apps/web`) with `NEXT_PUBLIC_API_URL` pointing to your deployed API base URL (e.g., `https://api.example.com/api`).

---

## Known Limitations

- Blocking and unblocking users is not implemented (kept out intentionally rather than shipping partial behavior).
- Password reset / email verification flows are not included in this scope.
- Pagination controls are supported by the API (`limit` / `offset` on `GET /api/users`), while the Discover UI currently displays up to the top 24 matches per search.
- In the build environment where this project was created, no external PostgreSQL daemon (`psql` / port `5432`) was installed; backend integration tests ran against `@electric-sql/pglite` (in-process PostgreSQL WASM executing `schema.sql`), so running `npm run db:migrate` against a standalone external PostgreSQL instance should be verified in your target environment.
