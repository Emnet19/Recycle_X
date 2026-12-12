# RecycleX Backend — Day 2 Architecture & Request Flow Guide

This document explains **what was built in Day 2** and **how each request flows** through the backend. It complements [`DAY1_FLOW_EXPLANATION.md`](../DAY1_FLOW_EXPLANATION.md).

Day 2 turns the Day 1 security foundation into working application features:

- Customer **pickup request** lifecycle
- Collector **assignment, acceptance, progress, and completion**
- Admin **assignment, reassignment, and status management**
- Admin **user listing, search, detail, and account status**
- Company **profile management** and **company-scoped collection records**
- Centralized **RBAC permission matrix**
- **Swagger** + **Postman** documentation and automated **unit tests**

Wallet / EcoCoins / financial transaction features are intentionally **not** part of Day 2 and remain unmounted.

---

## 1. Big Picture: Request Pipeline

Every Day 2 endpoint is authenticated and permission-checked before business logic runs:

```mermaid
flowchart LR
    Client[Client / Postman / Flutter] --> Sec[helmet + cors + 10kb JSON limit]
    Sec --> Log[requestLogger]
    Log --> Auth[authenticate\nJWT + DB status + tokenVersion]
    Auth --> RBAC[authorizePermissions\npermission check from ROLE_PERMISSIONS]
    RBAC --> Val[validate\nZod sanitization]
    Val --> RL[sensitiveRateLimiter\nwrite endpoints only]
    RL --> Ctrl[Controller\nHTTP input/output only]
    Ctrl --> Svc[Service\nownership + business rules]
    Svc --> DB[(MongoDB\nUser, Collection, AuditLog)]
    Svc --> Err[errorHandler\nsafe JSON error envelope]
```

**Core design rules (unchanged from Day 1):**

- **Controllers** only read `req` and send responses through `ApiResponse`.
- **Services** enforce ownership, state transitions, and eligibility.
- **Middleware** gates requests before controllers run.
- **Models** define the MongoDB schema and indexes.

---

## 2. Where Day 2 Is Mounted

From [`src/routes/index.ts`](../src/routes/index.ts):

```ts
router.use('/collections', collectionRoutes); // customer, collector, admin pickup flows
router.use('/company', companyRoutes);        // company profile + company collections
```

Day 1 routes (`/auth`, `/users`, `/roles`, `/audit`) remain mounted; `/users` gained Day 2 list/detail behavior.

---

## 3. Endpoint Summary

All paths are prefixed by `/api/v1`.

| Method | Path | Actor | Required permission / role |
|---|---|---|---|
| `POST` | `/collections` | Customer | `pickup:create` + rate limit |
| `GET` | `/collections/my` | Customer | `pickup:read:own` |
| `GET` | `/collections/my/:id` | Customer | `pickup:read:own` (ownership enforced) |
| `PATCH` | `/collections/my/:id/cancel` | Customer | `pickup:cancel:own` (ownership enforced) |
| `GET` | `/collections/assigned` | Collector | `pickup:read:assigned` |
| `GET` | `/collections/available` | Collector | `pickup:read:assigned` |
| `GET` | `/collections/assigned/:id` | Collector | `pickup:read:assigned` (ownership enforced) |
| `PATCH` | `/collections/assigned/:id/status` | Collector | `pickup:status:update` (ownership enforced) |
| `GET` | `/collections` | Admin | `pickup:read:any` |
| `GET` | `/collections/:id` | Admin | `pickup:read:any` |
| `PATCH` | `/collections/:id/assign` | Admin | `pickup:assign` + rate limit |
| `PATCH` | `/collections/:id/status` | Admin | `pickup:status:update` **AND** `pickup:read:any` |
| `GET` | `/users/profile` | Any active user | authenticated (no extra permission) |
| `PATCH` | `/users/profile` | Any active user | authenticated; strict allow-list |
| `GET` | `/users` | Admin | `users:read:all` |
| `GET` | `/users/pending` | Admin | `users:read:all` |
| `GET` | `/users/:id` | Admin | `users:read:detail` |
| `PATCH` | `/users/:id/approve` | Admin | `users:manage` + SoD |
| `PATCH` | `/users/:id/reject` | Admin | `users:manage` + SoD |
| `PATCH` | `/users/:id/status` | Admin | `users:status:update` + SoD |
| `GET` | `/company/profile` | Company | role `company` + `profile:read:own` |
| `PATCH` | `/company/profile` | Company | role `company` + `company:profile:manage` |
| `GET` | `/company/collections` | Company | role `company` + `company:collections:view` |
| `GET` | `/company/collections/:id` | Company | role `company` + `company:collections:view` (company scoping) |

> **Why the admin status route requires two permissions:** collectors also hold `pickup:status:update`. Requiring `pickup:read:any` in addition guarantees only admins can reach the admin-only status endpoint.

---

## 4. RBAC Permission Matrix

Single source of truth: [`src/constants/rbac.constant.ts`](../src/constants/rbac.constant.ts).

| Permission | customer | kebele_collector | community_collector | company | admin |
|---|:---:|:---:|:---:|:---:|:---:|
| `auth:login` / `auth:register` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `profile:read:own` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `profile:update:own` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `pickup:create` | ✓ | | | | ✓ |
| `pickup:read:own` | ✓ | | | | ✓ |
| `pickup:cancel:own` | ✓ | | | | ✓ |
| `pickup:read:assigned` | | ✓ | ✓ | | ✓ |
| `pickup:status:update` | | ✓ | ✓ | | ✓ |
| `pickup:complete` | | ✓ | ✓ | | ✓ |
| `pickup:read:any` | | | | | ✓ |
| `pickup:assign` / `pickup:reassign` | | | | | ✓ |
| `users:read:all` / `users:read:detail` | | | | | ✓ |
| `users:manage` / `users:status:update` | | | | | ✓ |
| `company:profile:manage` | | | | ✓ | ✓ |
| `company:collections:view` | | | | ✓ | ✓ |
| `audit:read` | | | | | ✓ |

Admin holds **every** permission. Helper functions: `getRolePermissions`, `hasPermission`, `hasAnyPermission`, `hasAllPermissions`.

---

## 5. Pickup Lifecycle State Machine

Defined in [`src/features/collections/collection.model.ts`](../src/features/collections/collection.model.ts) and enforced in [`collection.service.ts`](../src/features/collections/collection.service.ts).

```mermaid
stateDiagram-v2
    [*] --> PENDING: customer creates
    PENDING --> ASSIGNED: admin assigns collector
    ASSIGNED --> ACCEPTED: collector accepts
    ASSIGNED --> REJECTED: collector rejects
    ASSIGNED --> CANCELLED: admin cancels
    ACCEPTED --> IN_PROGRESS: collector starts
    ACCEPTED --> REJECTED: admin rejects
    ACCEPTED --> CANCELLED: admin cancels
    IN_PROGRESS --> COMPLETED: collector/admin completes
    IN_PROGRESS --> CANCELLED: admin cancels
    PENDING --> CANCELLED: customer/admin cancels
    PENDING --> REJECTED: admin rejects
    REJECTED --> ASSIGNED: admin reassigns
    REJECTED --> CANCELLED: admin cancels
    COMPLETED --> [*]
    CANCELLED --> [*]
```

**Enums**

- `PickupType`: `SCHEDULED`, `EMERGENCY`
- `PickupStatus`: `PENDING`, `ASSIGNED`, `ACCEPTED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `REJECTED`
- `WasteCategory`: `plastic`, `paper`, `metal`, `organic`, `electronic`

**Transition rules**

| Actor | Allowed transitions |
|---|---|
| Customer (cancel) | `PENDING → CANCELLED`, `ASSIGNED → CANCELLED`, `ACCEPTED → CANCELLED` |
| Collector | `ASSIGNED → ACCEPTED \| REJECTED`, `ACCEPTED → IN_PROGRESS`, `IN_PROGRESS → COMPLETED` |
| Admin | `PENDING → CANCELLED \| REJECTED`, `ASSIGNED → ACCEPTED \| REJECTED \| CANCELLED`, `ACCEPTED → IN_PROGRESS \| REJECTED \| CANCELLED`, `IN_PROGRESS → COMPLETED \| CANCELLED`, `REJECTED → CANCELLED` |

Additional guarantees:

- `ASSIGNED` can **only** be set by the assignment endpoint; the admin status endpoint rejects it with `400`.
- `ACCEPTED`, `IN_PROGRESS`, and `COMPLETED` require an assigned collector.
- Collector **rejection** clears `assignedCollectorId` so an admin can reassign.
- Completing sets `completedAt` and optionally records `actualWeightKg`.
- `COMPLETED` and `CANCELLED` are terminal.

---

## 6. Customer Pickup Flow

### Create — `POST /collections`

```mermaid
sequenceDiagram
    actor Customer
    participant API as Collections API
    participant Svc as CollectionService
    participant DB as MongoDB

    Customer->>API: POST /collections (Bearer token)
    API->>API: authenticate + pickup:create + rate limit
    API->>API: Zod strict validation (protected fields rejected)
    API->>Svc: createPickup(customerId, dto)
    Svc->>DB: Collection.create(status=PENDING, customerId, statusHistory)
    Svc-->>API: pickup
    API-->>Customer: 201 { success, data, message }
```

- `customerId` always comes from the verified JWT, never the body.
- `status`, `assignedCollectorId`, and `companyId` cannot be set by the customer.
- Rate limited by `sensitiveRateLimiter` (300 requests / minute / IP).

### Read / Cancel

- `GET /collections/my` — paginated; supports `status` filter; `meta` includes `page/limit/total/totalPages`.
- `GET /collections/my/:id` — queries with **both** `_id` and `customerId`; foreign ids return `404`.
- `PATCH /collections/my/:id/cancel` — same ownership filter; only cancellable states; writes a `statusHistory` entry and audit log.

---

## 7. Collector Flow

### Available work — `GET /collections/available`

1. Load the collector's `zoneOrSubcity` (authorized service area).
2. If empty → return an empty page (deny-by-default).
3. Load `PENDING` pickups, then keep only those whose `address.subcity` matches the zone **case-insensitively**.
4. Paginate in memory and return `meta`.

### Assigned work — `GET /collections/assigned`

- Filter: `assignedCollectorId === current user`.
- `GET /collections/assigned/:id` and status updates use the same ownership filter, so a collector can never read or mutate another collector's job (`404`).

### Status updates — `PATCH /collections/assigned/:id/status`

Body (strict):

```json
{
  "status": "ACCEPTED | IN_PROGRESS | COMPLETED | REJECTED",
  "actualWeightKg": 12.5,
  "note": "Optional note"
}
```

- Transitions validated by `COLLECTOR_TRANSITIONS`.
- `COMPLETED` sets `completedAt` and `actualWeightKg`.
- `REJECTED` releases the assignment.
- Every transition appends to `statusHistory` and writes an audit log.

---

## 8. Admin Pickup Flow

### Assign / Reassign — `PATCH /collections/:id/assign`

```mermaid
flowchart TD
    A[Admin assign request] --> B{Pickup exists?}
    B -- No --> N[404]
    B -- Yes --> C{Status in PENDING / ASSIGNED / REJECTED?}
    C -- No --> E400[400 Conflict]
    C -- Yes --> D{collectorId is ACTIVE collector?}
    D -- No --> E400
    D -- Yes --> F{companyId provided?}
    F -- Yes --> G{companyId is ACTIVE company?}
    G -- No --> E400
    G -- Yes --> H[Set assignedCollectorId, companyId, status=ASSIGNED]
    F -- No --> H
    H --> I[Append history, audit PICKUP_ASSIGNED, save]
```

- Collector must be role `kebele_collector` or `community_collector` and `ACTIVE`.
- Optional `companyId` must belong to an `ACTIVE` company account.
- Reassignment is allowed from `ASSIGNED` (and `REJECTED`).
- Rate limited by `sensitiveRateLimiter`.

### List / Detail

- `GET /collections` — admin filters: `status`, `category`, `subcity`, `customerId`, `collectorId`, plus pagination.
- `GET /collections/:id` — populates customer, assigned collector, and company summaries.

### Status management — `PATCH /collections/:id/status`

- Admin transitions only (`ADMIN_TRANSITIONS`).
- `ASSIGNED` is rejected (`400`) — use the assign endpoint.
- Requires an assigned collector for `ACCEPTED` / `IN_PROGRESS` / `COMPLETED`.

> Consumers (customers / collectors / companies) can only use the scoped routes above; they cannot list or mutate arbitrary pickups.

---

## 9. User Management (Admin) & Profile

### Sanitization

All user-shaped responses pass through `toPublicUser`, which strips:

- `passwordHash`
- `tokenVersion`
- `failedLoginAttempts`, `lockoutUntil`
- `mfaEnabled`

Detail responses additionally include `approvalInfo` (reviewer, timestamps, notes / rejection reason).

### Endpoints

- `GET /users?page=&limit=&status=&role=&search=` — `search` matches `email`, `fullName`, or `phoneNumber` (case-insensitive, regex-escaped).
- `GET /users/pending` — forces `status = PENDING_APPROVAL`.
- `GET /users/:id` — admin detail.
- `PATCH /users/:id/approve` — `PENDING_APPROVAL → ACTIVE`; records `approvalInfo`; SoD blocks self-approval (`403`).
- `PATCH /users/:id/reject` — `PENDING_APPROVAL → REJECTED`; requires `reason`; revokes sessions.
- `PATCH /users/:id/status` — suspend / reactivate / deactivate; requires `reason`; revokes sessions when not `ACTIVE`; SoD blocks changing own status.

### Own profile

- `GET /users/profile` — any authenticated active user.
- `PATCH /users/profile` — strict allow-list: `fullName`, `phoneNumber`, `zoneOrSubcity`.
- Attempts to set `role`, `status`, etc. fail Zod `.strict()` validation (`400`).

---

## 10. Company Operations

All `/company/*` routes require role `company` (via `authorizeRoles`) **and** a permission.

- `GET /company/profile` — own sanitized company profile.
- `PATCH /company/profile` — allow-list: `fullName`, `companyName`, `registrationNumber`, `phoneNumber`, `zoneOrSubcity`. Mass-assignment of `role` / `status` is rejected.
- `GET /company/collections` — records filtered by `companyId === own id`; optional `status`; paginated.
- `GET /company/collections/:id` — resolves with **both** `_id` and `companyId`, so another company's record returns `404`.

Company records only appear when an admin links them during assignment (`companyId` on `Collection`). Companies have no access to the global admin pickup list (`403`).

---

## 11. Validation Rules (Zod, strict)

### Create pickup

| Field | Rule |
|---|---|
| `type` | `SCHEDULED` (default) or `EMERGENCY` |
| `categories` | 1–5 values from the waste-category enum |
| `estimatedWeightKg` | positive number, max 100000 (optional) |
| `scheduledDate` | parseable date string |
| `address.street` | 2–200 chars |
| `address.subcity` | 2–120 chars |
| `address.kebele` | ≤ 120 chars (optional) |
| `address.coordinates` | `{ lat: -90..90, lng: -180..180 }` (optional) |
| `notes` | ≤ 1000 chars (optional) |

### Query / body schemas

- Pickup listing: `page ≥ 1`, `limit 1..100`, `status`, `category`, `subcity`, `customerId`, `collectorId`.
- Cancel: optional `note ≤ 500`.
- Collector status: enum `ACCEPTED | IN_PROGRESS | COMPLETED | REJECTED`, optional `actualWeightKg`, optional `note ≤ 500`.
- Admin status: any `PickupStatus` (but `ASSIGNED` rejected in service), optional `actualWeightKg`, optional `note`.
- Assign: required `collectorId` (ObjectId), optional `companyId` (ObjectId), optional `note ≤ 500`.
- Company profile: `fullName 2..120`, `companyName 2..150`, `registrationNumber 2..100`, `phoneNumber` normalized, `zoneOrSubcity ≤ 120`.
- User profile: `fullName 2..120`, `phoneNumber`, `zoneOrSubcity ≤ 120`.
- Approve: optional `decisionNotes ≤ 500`, optional `zoneOrSubcity ≤ 120`.
- Reject: `reason 5..500`.
- Status update: `status` enum + `reason 5..500`.

---

## 12. Response Envelopes & Error Codes

### Success

```json
{
  "success": true,
  "message": "Pickup request submitted successfully.",
  "data": { "...": "..." },
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 },
  "timestamp": "2026-12-11T00:00:00.000Z"
}
```

### Error

```json
{
  "success": false,
  "errorCode": "VALIDATION_ERROR | FORBIDDEN | NOT_FOUND | CONFLICT | ACCOUNT_INACTIVE | TOO_MANY_REQUESTS | ...",
  "message": "Human-readable, safe message.",
  "details": { "optional": "validation details" },
  "timestamp": "2026-12-11T00:00:00.000Z"
}
```

Common outcomes on Day 2 endpoints:

| Status | Meaning |
|---|---|
| `400` | Validation error, invalid transition, ineligible collector/company, ASSIGNED via status route |
| `401` | Missing / expired / invalid access token |
| `403` | Role/permission denied, inactive account, Separation-of-Duties violation |
| `404` | Not found, or not owned/assigned/scoped to the caller |
| `429` | Sensitive write rate limit exceeded |

---

## 13. Security Controls Added in Day 2

- **Central RBAC matrix** prevents permission drift between middleware and role seeding.
- **Server-side ownership** on every customer/collector/company query (404 to avoid enumeration).
- **No mass assignment**: `.strict()` schemas plus service-level allow-lists; `customerId`, `status`, `assignedCollectorId`, `companyId` are server-controlled.
- **Privilege-escalation guard**: admin status route requires `pickup:status:update` **and** `pickup:read:any`.
- **Assignment eligibility**: only `ACTIVE` collectors; optional `companyId` must be an `ACTIVE` company.
- **Rate limiting** on pickup creation and admin assignment (`sensitiveRateLimiter`).
- **Audit logging** on create, cancel, assign, and every status change/rejection.
- **Sanitized output** via `toPublicUser` and company profile mapping.

Transactions are intentionally not used because the local standalone MongoDB deployment does not support them. Lifecycle changes are single-document writes, so this does not affect correctness for Day 2 scope.

---

## 14. Using the Postman Collection

File: [`postman/RecycleX_Day2.postman_collection.json`](../postman/RecycleX_Day2.postman_collection.json)

### Collection variables

| Variable | Purpose |
|---|---|
| `baseUrl` | `http://localhost:5000/api/v1` |
| `customerToken` / `collectorToken` / `companyToken` / `adminToken` | Bearer tokens captured by the login requests |
| `refreshToken` | Customer refresh token captured at login |
| `pickupId` | Auto-saved by "Create Scheduled Pickup" |
| `emergencyPickupId` | Auto-saved by "Create Emergency Pickup" |
| `collectorId` / `companyId` | Auto-saved from collector/company login, or set manually |
| `targetUserId` | Target account for admin approval/status requests |

### Run order

1. **00. Setup — Login & Tokens** (replace demo credentials)
2. **01. Profile (All Roles)**
3. **02. Customer — Pickup Lifecycle** (creates `pickupId`)
4. **03. Collector — Assigned Work** (after an admin assigns the pickup)
5. **04. Admin — Pickup Management**
6. **05. Admin — User Management**
7. **06. Company — Profile & Records**
8. **07. Security Regression** (verifies 403/400 guards)

> To exercise the collector flow end to end: create a pickup (folder 02), assign it (folder 04), then run folder 03.

---

## 15. Tests

- Day 1 regression: [`tests/day1.unit.test.ts`](../tests/day1.unit.test.ts)
- Day 2 suite: [`tests/day2.unit.test.ts`](../tests/day2.unit.test.ts)

```bash
npm test
```

The Day 2 suite uses in-memory model stubs (no external MongoDB required) and covers RBAC boundaries, cross-customer isolation, assignment eligibility, invalid transitions, rejection/reassignment, service-area filtering, mass-assignment protection, admin filtering/approval/SoD, suspended-account blocking, and company scoping.

---

## 16. File Map

| Responsibility | Key Files |
|---|---|
| Permissions & RBAC matrix | `src/constants/permissions.constant.ts`, `src/constants/rbac.constant.ts` |
| Authorization middleware | `src/middleware/authorize.middleware.ts` |
| Rate limiting | `src/middleware/rate-limit.middleware.ts` |
| Pickup model / validation / service / controller / routes | `src/features/collections/*` |
| Company profile & records | `src/features/company/*` |
| User profile & admin user management | `src/features/users/*` |
| Audit actions | `src/features/audit/audit-log.model.ts` |
| Route mounting | `src/routes/index.ts` |
| Swagger endpoints | `src/docs/swagger.config.ts` |
| Postman collection | `postman/RecycleX_Day2.postman_collection.json` |
| Tests | `tests/day2.unit.test.ts` |

---

## 17. Known Limitations / Out of Scope

- Wallet, EcoCoins, financial transactions, rewards, notifications, QR codes, and analytics are **not** implemented in Day 2; the wallet module stays unmounted.
- No file/image upload for pickups in this phase.
- No real-time tracking; collectors update status manually.
- Company revenue/material-batch processing is future scope; Day 2 only links collection records to a company and exposes them read-only.
- MongoDB transactions are skipped (standalone local deployment).
