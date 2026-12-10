# RecycleX Backend — Day 1 Architecture & Request Flow Guide

This document explains **what was built in Day 1** and **how every request flows** through the backend, step by step.

---

## 1. Big Picture: How the Pieces Fit Together

Day 1 builds the **security, authentication, RBAC, and account-approval foundation** inside `backend/src/`.  
Every incoming HTTP request passes through a strict middleware pipeline before reaching business logic:

```mermaid
flowchart LR
    Client[Client / Postman / Flutter] --> Sec[Security Middleware\nhelmet + cors + 10kb JSON limit]
    Sec --> Log[requestLogger]
    Log --> Rate[authRateLimiter\nauth routes only]
    Rate --> Val[validate\nZod schema sanitization]
    Val --> Auth[authenticate\nJWT + DB status + tokenVersion]
    Auth --> RBAC[authorizeRoles\nserver-side role check]
    RBAC --> Ctrl[Controller\nHTTP input/output only]
    Ctrl --> Svc[Service\nbusiness rules + security checks]
    Svc --> DB[(MongoDB\nUser, RefreshSession, Role, AuditLog)]
    Svc --> Err[errorHandler\nsafe JSON error, no stack traces]
```

**Core design rule:**
- **Controllers** only read `req` and send HTTP responses via `ApiResponse`.
- **Services** hold all business and security rules.
- **Models** define MongoDB schemas and constraints.
- **Middleware** enforces security gates before controllers ever run.

---

## 2. Startup Flow (Fail-Safe Boot)

When you run `npm run dev` (or `npm start`), execution starts in [`src/server.ts`](src/server.ts):

1. **Environment validation** ([`src/config/env.config.ts`](src/config/env.config.ts)):
   - `loadEnv()` validates `MONGO_URI`, `JWT_ACCESS_SECRET` (min 32 chars), `JWT_REFRESH_SECRET` (min 32 chars, must differ from access secret), Argon2id settings, and rate-limit settings.
   - If anything is missing or invalid, the process prints the field error and **exits immediately (`process.exit(1)`)** — no hardcoded fallback secrets exist in source code.
2. **Database connection** ([`src/database/connection.ts`](src/database/connection.ts)):
   - `connectDatabase()` connects Mongoose to `env.MONGO_URI`.
   - If MongoDB is unreachable, it throws and `server.ts` **aborts startup (`process.exit(1)`)** instead of running in a broken offline state.
3. **RBAC role seeding** ([`src/features/roles/role.service.ts`](src/features/roles/role.service.ts)):
   - `roleService.seedDefaultRoles()` ensures the 5 predefined roles (`customer`, `kebele_collector`, `community_collector`, `company`, `admin`) exist in the `Role` collection.
4. **Express app creation** ([`src/app.ts`](src/app.ts) & [`src/routes/index.ts`](src/routes/index.ts)):
   - Mounts `/api/v1/health`, `/api/v1/docs`, `/api/v1/auth`, `/api/v1/users`, `/api/v1/roles`, and `/api/v1/audit`.
   - Pre-existing Day 2–4 folders (`collections`, `wallet`, `company`) remain on disk **unmounted** during Day 1.

---

## 3. Initial Administrator Setup Flow

Because public `admin` registration is blocked, the first Admin is created out-of-band via [`src/scripts/seed-admin.ts`](src/scripts/seed-admin.ts) (`npm run seed:admin`):

```mermaid
flowchart TD
    Start[npm run seed:admin] --> EnvCheck[Validate INITIAL_ADMIN_* env vars\nincluding 12+ char strong password]
    EnvCheck --> SeedRoles[Seed 5 default RBAC roles]
    SeedRoles --> Exists{Does any ADMIN\nalready exist?}
    Exists -- Yes --> Abort[Skip & exit cleanly\nprevents duplicate initial Admin]
    Exists -- No --> Hash[Hash password with Argon2id]
    Hash --> Save[Create User\nrole=admin, status=ACTIVE]
    Save --> Audit[Write USER_REGISTERED audit log]
```

---

## 4. Registration Flow (`POST /api/v1/auth/register`)

Implemented in [`src/features/auth/auth.validation.ts`](src/features/auth/auth.validation.ts) and [`src/features/auth/auth.service.ts`](src/features/auth/auth.service.ts):

1. **Rate limiter** checks IP request count.
2. **Zod validation** (`registerSchema`):
   - Normalizes email (`lowercase`, `trim`) and phone number (strips spaces/parentheses/hyphens, e.g. `+251 911223344` → `+251911223344`).
   - Enforces strong password: **12–128 characters**, uppercase, lowercase, digit, and special character.
   - **Blocks `role: "admin"`** (and `authService.register` enforces a second `403` defense-in-depth check).
3. **Duplicate check**: Rejects with `409 Conflict` if `email` OR `phoneNumber` already exists.
4. **Argon2id hashing**: Hashes password via `PasswordSecurity.hash()`. Plaintext passwords are never saved or logged.
5. **Role-based initial status**:
   - `customer` → `status: ACTIVE` → issues `accessToken` + `refreshToken` (hashed and stored in `RefreshSession`). *(Note: no SMS/email OTP provider is connected in Day 1, so `isEmailVerified` remains `false`.)*
   - `kebele_collector`, `community_collector`, `company` → `status: PENDING_APPROVAL` → **no tokens issued**; account waits for Admin review.
6. **Audit log**: Records `USER_REGISTERED`.

---

## 5. Login, Refresh Rotation & Logout Flow

```mermaid
sequenceDiagram
    actor User
    participant API as Express Auth Routes
    participant DB as MongoDB (User & RefreshSession)

    User->>API: POST /auth/login (email, password)
    API->>DB: Find user (+passwordHash)
    API->>API: Verify lockout & Argon2id password FIRST
    Note over API: Wrong email or wrong password both return<br/>401 "Invalid email or password."
    API->>API: Check status == ACTIVE (else 403)
    API->>DB: Store SHA-256(refreshToken) in RefreshSession
    API-->>User: 200 { user, tokens: { accessToken, refreshToken } }

    User->>API: POST /auth/refresh-token (refreshToken)
    API->>DB: Lookup RefreshSession by SHA-256(token)
    alt Session already revoked (Token Reuse!)
        API->>DB: Revoke entire familyId + increment user.tokenVersion
        API-->>User: 401 Unauthorized
    else Valid active session
        API->>DB: Mark old session ROTATED, store new hashed session
        API-->>User: 200 { tokens: { newAccessToken, newRefreshToken } }
    end

    User->>API: POST /auth/logout (Bearer accessToken + refreshToken)
    API->>DB: Revoke RefreshSession + increment user.tokenVersion
    API-->>User: 204 No Content
```

**Why this matters for security:**
- **Never stores plaintext refresh tokens**: Only `SHA-256(refreshToken)` is persisted in MongoDB.
- **Reuse detection**: If a stolen refresh token is replayed after rotation, the entire token `familyId` is immediately revoked and `tokenVersion` is incremented.
- **No status enumeration on bad passwords**: Password verification runs *before* revealing `PENDING_APPROVAL`, `REJECTED`, `SUSPENDED`, or `DEACTIVATED`.

---

## 6. Protected Route & RBAC Verification Flow

Every protected endpoint (like `GET /api/v1/auth/me`, `PATCH /api/v1/users/:id/approve`, `GET /api/v1/audit`) passes through:

1. **`authenticate`** ([`src/middleware/authenticate.middleware.ts`](src/middleware/authenticate.middleware.ts)):
   - Extracts `Bearer <accessToken>` and verifies the JWT signature + expiration.
   - **Queries MongoDB** for the user to confirm:
     - The user still exists.
     - `user.tokenVersion === payload.tokenVersion` (immediately rejects tokens from logged-out, role-changed, or suspended users).
     - `user.status === AccountStatus.ACTIVE` (blocks pending, rejected, suspended, and deactivated accounts even if they hold an unexpired JWT).
2. **`authorizeRoles(...allowedRoles)`** ([`src/middleware/authorize.middleware.ts`](src/middleware/authorize.middleware.ts)):
   - Compares the fresh DB `req.user.role` against allowed roles; returns `403 Forbidden` if unauthorized.

---

## 7. Admin Approval & Separation of Duties Flow

- **Pending Account Review** (`GET /api/v1/users/pending`, `PATCH /api/v1/users/:id/approve`, `PATCH /api/v1/users/:id/reject`):
  - Only `admin` can list `PENDING_APPROVAL` users and transition them to `ACTIVE` (recording `approvalInfo` + audit log) or `REJECTED` (revoking any sessions + recording reason).
  - Admins are blocked from modifying or approving/rejecting their own account status.
- **Role-Change Maker-Checker Workflow** (`POST /api/v1/roles/requests`, `PATCH /api/v1/roles/requests/:id/review`):
  - Enforces **Separation of Duties**: `reviewerId` must differ from both `requesterId` and `targetUserId`.
  - When approved, updates the user's `role`, increments `tokenVersion`, revokes active `RefreshSession`s, and logs `ROLE_CHANGED` + `ROLE_CHANGE_APPROVED` to `AuditLog`.

---

## 8. Quick Reference: Where Each File Lives

| Responsibility | Key Files |
|---|---|
| Env & startup fail-safe | `src/config/env.config.ts`, `src/database/connection.ts`, `src/server.ts` |
| Express app & routing | `src/app.ts`, `src/routes/index.ts`, `src/docs/swagger.config.ts` |
| Middleware pipeline | `src/middleware/{authenticate,authorize,validate,rate-limit,error-handler,not-found,request-logger}.middleware.ts` |
| Crypto helpers | `src/security/{password,jwt,cors}.security.ts` |
| Authentication & sessions | `src/features/auth/*` (`refresh-session.model.ts`, `auth.{service,controller,routes,validation,types}.ts`) |
| Users & approvals | `src/features/users/*` |
| RBAC roles & SoD requests | `src/features/roles/*` |
| Immutable audit logs | `src/features/audit/*` |
| Initial Admin CLI | `src/scripts/seed-admin.ts` |
| Tests & Postman | `tests/day1.unit.test.ts`, `tests/day1.test.ts`, `postman/RecycleX_Day1.postman_collection.json` |
