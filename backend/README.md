# RecycleX Backend — Day 1 Foundation

Secure Node.js / Express / TypeScript / MongoDB REST API for the **RecycleX** waste collection and resource recovery platform (**Day 1 Scope**: Backend Foundation, Authentication, Initial RBAC, Account Approval Workflow, and Secure Initial Admin Setup).

---

## Required Software & Dependencies

- **Node.js**: `>= 22.x`
- **npm**: `>= 10.x`
- **MongoDB**: Local MongoDB Community Server (`>= 7.x`) or MongoDB Atlas URI
- **Core Packages**: `express`, `mongoose`, `zod`, `jsonwebtoken`, `argon2`, `helmet`, `cors`, `express-rate-limit`, `dotenv`, `swagger-ui-express`
- **Dev & Test Packages**: `typescript`, `tsx`, `vitest`, `supertest`, `mongodb-memory-server`

---

## Environment Variables & MongoDB Configuration

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Set required values in `.env` (the server validates all variables with Zod on startup and exits safely if required keys are missing or insecure):

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | No (default `development`) | `development`, `production`, or `test` |
| `PORT` | No (default `5000`) | HTTP server port |
| `API_PREFIX` | No (default `/api/v1`) | Base API prefix |
| `MONGO_URI` | **Yes** | MongoDB connection URI (local or MongoDB Atlas) |
| `JWT_ACCESS_SECRET` | **Yes** | Minimum 32-char secret (must differ from refresh secret) |
| `JWT_REFRESH_SECRET` | **Yes** | Minimum 32-char secret (must differ from access secret) |
| `JWT_ACCESS_EXPIRES_IN` | No (default `15m`) | Access JWT lifetime |
| `JWT_REFRESH_EXPIRES_IN` | No (default `7d`) | Refresh JWT lifetime |
| `ARGON_TIME_COST` | No (default `3`) | Argon2id iterations |
| `ARGON_MEMORY_COST` | No (default `65536`) | Argon2id memory in KiB |
| `ARGON_PARALLELISM` | No (default `4`) | Argon2id threads |
| `CORS_ORIGIN` | No | Comma-separated allowed origins |
| `AUTH_RATE_LIMIT_WINDOW_MS` | No (default `900000`) | Rate-limit window in ms |
| `AUTH_RATE_LIMIT_MAX` | No (default `20`) | Max auth attempts per window |

> **Important:** The server fails fast on startup if `MONGO_URI`, `JWT_ACCESS_SECRET`, or `JWT_REFRESH_SECRET` is missing, or if MongoDB is unreachable.

---

## Installation & Running

```bash
cd backend

# Install dependencies
npm install

# Run development server (hot-reload)
npm run dev

# Build for production & run compiled JS
npm run build
npm start
```

---

## Secure Initial Admin Setup

Public `ADMIN` registration is disabled (`POST /api/v1/auth/register` rejects `role: "admin"`).  
Provision the first administrator out-of-band using environment variables:

```powershell
# Example (PowerShell)
$env:INITIAL_ADMIN_EMAIL="admin@recyclex.org"
$env:INITIAL_ADMIN_PASSWORD="YourStrong!12+CharPassword"
$env:INITIAL_ADMIN_FULL_NAME="System Administrator"
$env:INITIAL_ADMIN_PHONE="+251911000000"
npm run seed:admin
```

- Hashes password with **Argon2id**.
- Validates 12+ character password complexity.
- Seeds the 5 predefined RBAC roles in MongoDB (`customer`, `kebele_collector`, `community_collector`, `company`, `admin`).
- **Duplicate protection**: refuses to create a second initial Admin if an `admin` account already exists.

---

## Day 1 API Endpoints

| Method | Path | Auth | Role(s) | Purpose |
|---|---|---|---|---|
| `GET` | `/api/v1/health` | Public | — | Server & DB health check |
| `GET` | `/api/v1/docs` | Public | — | Swagger UI docs |
| `POST` | `/api/v1/auth/register` | Public (Rate-limited) | `customer`, `kebele_collector`, `community_collector`, `company` | Account registration |
| `POST` | `/api/v1/auth/login` | Public (Rate-limited) | Active users | Login & issue tokens |
| `POST` | `/api/v1/auth/refresh-token` | Public (Rate-limited) | Active users | Rotate refresh token pair |
| `POST` | `/api/v1/auth/logout` | JWT | Active users | Revoke session(s) & bump `tokenVersion` |
| `GET` | `/api/v1/auth/me` | JWT | Active users | Get authenticated user info |
| `GET` | `/api/v1/users/profile` | JWT | Active users | View own profile |
| `PATCH` | `/api/v1/users/profile` | JWT | Active users | Update allowed profile fields |
| `GET` | `/api/v1/users/pending` | JWT | `admin` | List accounts awaiting approval |
| `GET` | `/api/v1/users` | JWT | `admin` | List all users |
| `PATCH` | `/api/v1/users/:id/approve` | JWT | `admin` | Approve `PENDING_APPROVAL` account |
| `PATCH` | `/api/v1/users/:id/reject` | JWT | `admin` | Reject `PENDING_APPROVAL` account |
| `PATCH` | `/api/v1/users/:id/status` | JWT | `admin` | Suspend / activate / deactivate user |
| `GET` | `/api/v1/roles` | JWT | Active users | List RBAC role definitions |
| `POST` | `/api/v1/roles/requests` | JWT | `admin` | Submit role-change request |
| `PATCH` | `/api/v1/roles/requests/:id/review` | JWT | `admin` | Approve/reject role change (SoD enforced) |
| `GET` | `/api/v1/audit` | JWT | `admin` | Read immutable audit logs |
| `GET` | `/api/v1/audit/users/:userId` | JWT | `admin` | Read per-user audit history |

> Pre-existing `collections`, `wallet`, and `company` feature files are intentionally unmounted during Day 1 and reserved for Days 2–4.

---

## Registration & Account Verification Note

- **Customer**: Self-registers into `ACTIVE` status (Day 1 has no external Email/SMS OTP provider configured yet; `isEmailVerified` and `isPhoneVerified` remain `false` until an external provider is integrated in a later phase).
- **Kebele Collector / Community Collector / Company**: Self-registers into `PENDING_APPROVAL` status without tokens until approved by an `admin`.
- **Admin**: No public registration; provisioned via `npm run seed:admin`.

---

## Security Controls Implemented

- **Argon2id password hashing** (`passwordHash` excluded from queries via `select: false`).
- **Strong password policy** (minimum 12 chars, upper/lower/digit/special char via Zod).
- **Generic login failure messages** (`Invalid email or password.`) checked prior to status disclosure, plus 5-attempt temporary lockout.
- **Hashed refresh sessions & rotation**: refresh tokens stored as SHA-256 digests (`RefreshSession`), rotated on each use, with token-family revocation on reuse detection.
- **DB-backed JWT authentication**: verifies signature, `tokenVersion`, and `AccountStatus.ACTIVE` on every protected request.
- **Server-side RBAC & Separation of Duties**: blocks public Admin registration, blocks self-approval/self-status modification, and enforces `requesterId !== reviewerId && targetUserId !== reviewerId`.
- **Rate limiting** on `/auth/register`, `/auth/login`, `/auth/refresh-token`.
- **Safe error handling**: stack traces and secrets are never exposed in HTTP responses or logs.

---

## Running Tests & Postman

```bash
cd backend
npm test                # Runs Vitest + Supertest Day 1 verification suite (uses in-memory model stubs)
npm run test:integration # Runs full MongoDB integration tests (uses TEST_MONGO_URI or mongodb-memory-server)
npm run typecheck
```

To run the integration tests against an already-running local MongoDB or Atlas URI (skipping `mongodb-memory-server` binary download):

```powershell
$env:MONGO_TEST_URI="mongodb://127.0.0.1:27017/recyclex_test"
npm test
```

Import `postman/RecycleX_Day1.postman_collection.json` into Postman to test endpoints manually.
