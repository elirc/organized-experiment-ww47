# Auth And Permissions

## Auth flows

- Browser session auth starts in `src/app/api/auth/login/route.ts` when `POST` parses `loginSchema`, then `src/services/auth-service.ts` runs `loginUser()` to verify the password and create a hashed session record. The cookie name comes from `SESSION_COOKIE_NAME` in `src/lib/auth/session.ts`.
- Session verification happens in `src/lib/auth/session.ts` inside `getRequestSession()` for APIs and `requirePageSession()` for pages. Both paths resolve the cookie token, hash it with `hashSessionToken()`, and look up the stored record through `src/repositories/session-repository.ts`.
  **Correction (gap):** the lookup checks expiry (`src/lib/auth/session.ts:47`) but never checks `User.isActive`. Login refuses inactive users (`src/repositories/user-repository.ts:18-24`), yet a session created before deactivation keeps working for up to 14 days (`src/lib/auth/session.ts:22`). See finding A2 below.
- Event ingestion does not use browser sessions. `src/app/api/events/route.ts` validates the payload, then `src/services/event-ingestion-service.ts` runs `findActiveEventSourceByKey()` from `src/repositories/event-source-repository.ts` before any raw event write occurs.

## RBAC

- The role and permission vocabulary lives in `src/types/auth.ts`.
- The role-to-permission map is centralized in `src/lib/auth/permissions.ts` inside `rolePermissions`.
- API authorization is enforced in `src/lib/http/route-guards.ts` inside `withRouteGuard()`. The route guard rejects missing sessions with `401 UNAUTHENTICATED` and insufficient roles with `403 FORBIDDEN` before service code runs.
- Page-level permission gating happens in `src/lib/auth/session.ts` inside `requirePageSession(permission)`. The page redirects to `/dashboard` if the session exists but the role lacks the requested permission.

## Role matrix

- `ADMIN`
  Can view metrics, view raw events, create metric views, manage jobs, manage users, and perform ingestion-capable operations.
- `ANALYST`
  Can view metrics, inspect raw events, and create metric views.
- `INGESTOR`
  Can manage jobs and perform ingestion-related work, but cannot see metric dashboards.
  **Correction:** "ingestion-related work" has no effect in code. The `ingest_events` permission is granted (`src/lib/auth/permissions.ts:23`) but no route or service ever checks it; `POST /api/events` authenticates by source key, not by session. Also, an `INGESTOR` cannot reach the dashboard at all: `/dashboard` redirects a session without `view_metrics` back to `/dashboard`, which loops (finding A1).
- `VIEWER`
  Can view metrics and create personal/shared metric views, but cannot inspect raw events or admin jobs.

## Ownership and data isolation

- Private saved metric views are scoped in `src/repositories/metric-view-repository.ts` inside `listMetricViewsVisibleToSession()`. For non-admin users the Prisma `where` clause only allows `ownerUserId = session.userId` or `visibility = "SHARED"`.
- Ownership for new saved views is derived in `src/services/metric-view-service.ts` inside `createSavedMetricView()`, which always sets `ownerUserId` from `session.userId` instead of trusting client input.
- Last-admin protection lives in `src/services/user-service.ts` inside `updateDashboardUserRole()`. Before demoting an admin, it calls `countActiveAdmins()` from `src/repositories/user-repository.ts`.
  **Correction (race):** the count and the update run inside one `prisma.$transaction` (`src/services/user-service.ts:31`), but at PostgreSQL's default READ COMMITTED isolation that does not stop two concurrent demotions of two different admins. Each transaction counts 2 and proceeds. See finding A5.

## Audit logging

- Login success and failure are recorded in `src/services/auth-service.ts` via `createAuditLog()`.
- Event ingestion writes an audit record in `src/services/event-ingestion-service.ts` after `createAnalyticsEvent()` succeeds.
- Job queue, start, completion, and failure events are recorded in `src/services/aggregation-job-service.ts`.
- User role changes are logged in `src/services/user-service.ts`.

## Multi-tenancy

Multi-tenancy is not implemented because the current product is a single admin dashboard, not an organization-hosted SaaS control plane. The current code still keeps the data boundary explicit enough to add tenancy later.

To add tenant isolation later without rewriting the app:

- Add `tenantId` to tenant-owned models in `prisma/schema.prisma`: `User`, `Session`, `EventSource`, `AnalyticsEvent`, `DailyMetricRollup`, `AggregationJobRun`, `MetricView`, and `AuditLog`.
- Extend `AppSession` in `src/types/auth.ts` and `getSessionFromToken()` in `src/lib/auth/session.ts` so every authenticated request carries `tenantId`.
- Update every repository query to filter by `tenantId`, especially `src/repositories/analytics-event-repository.ts`, `src/repositories/daily-metric-rollup-repository.ts`, `src/repositories/aggregation-job-repository.ts`, and `src/repositories/metric-view-repository.ts`.
- Keep route guards in `src/lib/http/route-guards.ts` unchanged, but make services pass `tenantId` to repositories explicitly so scoping stays reviewable.

## Route-by-route gate table

Every HTTP entry point in `src/app/api`, with the gate that protects it and the extra check the service layer adds. "Guard" means `withRouteGuard` from `src/lib/http/route-guards.ts:27-69`.

| Method and path | Gate | Where the gate is declared | Roles that pass | Service-level check |
| --- | --- | --- | --- | --- |
| `POST /api/auth/login` | none (public) | `src/app/api/auth/login/route.ts:9` | anyone | `loginUser()` returns one `401 INVALID_CREDENTIALS` for unknown email, inactive user, or wrong password (`src/services/auth-service.ts:27-39`) |
| `POST /api/auth/logout` | none (session optional) | `src/app/api/auth/logout/route.ts:5` | anyone | deletes the session row by token hash if a cookie is present; always `200` (`src/app/api/auth/logout/route.ts:14-28`) |
| `POST /api/events` | source key in the JSON body | `src/app/api/events/route.ts:7-10` | any caller holding an `ACTIVE` key | `findActiveEventSourceByKey()` or `401 INVALID_SOURCE_KEY` (`src/services/event-ingestion-service.ts:27-31`) |
| `GET /api/events/recent` | guard, `view_raw_events` | `src/app/api/events/recent/route.ts:5-6` | ADMIN, ANALYST | fixed limit of 25 (`src/services/event-query-service.ts:13-15`) |
| `GET /api/metrics/overview` | guard, `view_metrics` | `src/app/api/metrics/overview/route.ts:6-7` | ADMIN, ANALYST, VIEWER | none beyond filter parsing |
| `GET /api/metrics/trends` | guard, `view_metrics` | `src/app/api/metrics/trends/route.ts:6-7` | ADMIN, ANALYST, VIEWER | none beyond filter parsing |
| `GET /api/metric-views` | guard, `create_metric_views` | `src/app/api/metric-views/route.ts:9-10` | ADMIN, ANALYST, VIEWER | non-admins see own rows plus `SHARED` (`src/repositories/metric-view-repository.ts:46-56`) |
| `POST /api/metric-views` | guard, `create_metric_views` | `src/app/api/metric-views/route.ts:17-18` | ADMIN, ANALYST, VIEWER | owner is always `session.userId` (`src/services/metric-view-service.ts:43`) |
| `GET /api/jobs/aggregation` | guard, `manage_jobs` | `src/app/api/jobs/aggregation/route.ts:9-10` | ADMIN, INGESTOR | none; returns every job ever created (`src/repositories/aggregation-job-repository.ts:34-47`) |
| `POST /api/jobs/aggregation` | guard, `manage_jobs` | `src/app/api/jobs/aggregation/route.ts:17-18` | ADMIN, INGESTOR | `409 JOB_ALREADY_OPEN` if a QUEUED or RUNNING job exists for the date (`src/services/aggregation-job-service.ts:33-45`) |
| `POST /api/internal/jobs/process-next` | guard, `manage_jobs` | `src/app/api/internal/jobs/process-next/route.ts:5-6` | ADMIN, INGESTOR | conditional claim (`src/services/aggregation-job-service.ts:83-97`) |
| `GET /api/users` | guard, `manage_users` | `src/app/api/users/route.ts:9-10` | ADMIN | none |
| `PATCH /api/users` | guard, `manage_users` | `src/app/api/users/route.ts:17-18` | ADMIN | `404 USER_NOT_FOUND`, `409 LAST_ADMIN_PROTECTION` (`src/services/user-service.ts:34-48`) |

Pages are gated separately by `requirePageSession()` (`src/lib/auth/session.ts:77-89`):

| Page | Gate | File:line | Notes |
| --- | --- | --- | --- |
| `/` | session lookup only | `src/app/page.tsx:5-7` | Redirects to `/dashboard` or `/login`. |
| `/login` | none | `src/app/login/page.tsx:3` | Pre-fills `admin@example.com` / `password123` (`src/components/forms/login-form.tsx:18-19`). |
| `/dashboard/*` layout | any session | `src/app/dashboard/layout.tsx:9` | No session: redirect to `/login`. |
| `/dashboard` | `view_metrics` | `src/app/dashboard/page.tsx:6` | Renders `UserAdminPanel` when `session.role === "ADMIN"` (`src/app/dashboard/page.tsx:22`), a role check, not a `manage_users` check. |
| `/dashboard/events` | `view_raw_events` | `src/app/dashboard/events/page.tsx:5` | |
| `/dashboard/jobs` | `manage_jobs` | `src/app/dashboard/jobs/page.tsx:5` | |
| `/dashboard/views` | `create_metric_views` | `src/app/dashboard/views/page.tsx:5` | |

There is no `middleware.ts` or `proxy.ts` anywhere in the repo, so these per-file gates are the only protection.

## Inside the auth wrapper

`withRouteGuard(options, handler)` returns `guardedRoute(request)` (`src/lib/http/route-guards.ts:31`). In order:

1. **Resolve the session** (`:33`). `getRequestSession()` reads the raw `cookie` header, finds `admin_analytics_session=`, and takes the text after the first `=` (`src/lib/auth/session.ts:61-67`). The token is 64 hex characters (`src/lib/auth/session.ts:24-26`), so the split is safe for tokens this app issues.
2. **Look it up by hash** (`src/lib/auth/session.ts:45`). The cookie value is hashed with SHA-256 and matched against the unique `Session.tokenHash` column (`prisma/schema.prisma:65`). The raw token is never stored.
3. **Check expiry on read** (`src/lib/auth/session.ts:47`). An expired row returns `null`. Nothing deletes expired rows; they just stop working.
4. **Build `AppSession` from the live user row** (`src/lib/auth/session.ts:51-58`). The role comes from `sessionRecord.user.role`, so a role change takes effect on the user's next request. `isActive` is not read.
5. **No session: `401 UNAUTHENTICATED`** (`src/lib/http/route-guards.ts:35-37`).
6. **Wrong role: `403 FORBIDDEN`** with message `Role X cannot perform this action.` (`src/lib/http/route-guards.ts:39-45`).
7. **Run the handler** (`:47-50`). The `await` matters: without it, a rejected handler promise would skip the `catch` below.
8. **Map errors** (`:51-66`):

| Thrown value | Response | Evidence |
| --- | --- | --- |
| `ZodError` | `400 INVALID_INPUT`, `details.issues` | `:52-56` |
| `AppError` | its own status and code | `:58-60` |
| anything else, including `SyntaxError` from `request.json()` | `500 INTERNAL_SERVER_ERROR` with the raw `error.message` | `:62-66` |

The last row is the "zod -> 500" family defect in a slightly different form. Zod errors are mapped correctly, but a body that is not valid JSON never reaches Zod. `request.json()` throws a `SyntaxError`, and the client gets `500` with the JavaScript parser's message as `error.message` (`:65`). The two hand-written handlers behave the same way: `src/app/api/events/route.ts:26-30` and `src/app/api/auth/login/route.ts:37-47`.

## How the internal job route is protected

`POST /api/internal/jobs/process-next` is protected by exactly one thing: `withRouteGuard({ permission: "manage_jobs" })` (`src/app/api/internal/jobs/process-next/route.ts:5-7`).

- **No secret, no network check, no middleware.** The word "internal" is only part of the path. Any browser session with `manage_jobs` can call it, which means `ADMIN` and `INGESTOR` (`src/lib/auth/permissions.ts:14-23`). Trace it: an `INGESTOR` session passes `hasPermission("INGESTOR", "manage_jobs")` at `src/lib/http/route-guards.ts:39`, so the handler runs and returns `200 { ok: true, data: { processedJob } }`.
- **Cross-site requests are blocked by the cookie, not by the route.** The session cookie is `SameSite=Lax` (`src/app/api/auth/login/route.ts:19`), so modern browsers do not attach it to a cross-site `POST`. There is no CSRF token. A page on the same site could still trigger it (by reading).
- **The request body is ignored.** The UI sends `{}` (`src/hooks/use-jobs.ts:51`). A `processQueuedJobsSchema` with `maxJobs` exists (`src/lib/validation/job-schemas.ts:17-19`) but nothing imports it. **Correction:** the header of `job-schemas.ts` says the process-next route uses it (`src/lib/validation/job-schemas.ts:5`); it does not.
- **The work runs inside the HTTP request.** Claiming, the raw SQL summary, and the rollup rewrite all happen before the response is sent (`src/services/aggregation-job-service.ts:74-174`).
- **The script path has no auth at all, by design.** `scripts/process-queued-jobs.ts:5-7` calls the same service with `actorUserId: null`. The service then writes `updatedById` as the job's creator (`src/services/aggregation-job-service.ts:91`, `:154`, `:185`), so the database credits the person who queued the job with work a script did. The audit rows get `actorUserId: null` (`:107`, `:161`, `:192`).

If the route really should be internal, the usual fixes are a shared-secret header checked before the session (for a cron caller) or a narrower permission such as `run_jobs` granted only to `ADMIN`.

## Permissions defined but never enforced

| Item | Defined at | Used by | Effect |
| --- | --- | --- | --- |
| `ingest_events` permission | `src/types/auth.ts:11`, `src/lib/auth/permissions.ts:20`, `:23` | nothing | Granting or removing it changes nothing. |
| `assertPermission()` | `src/lib/auth/permissions.ts:31-35` | nothing | Would throw a plain `Error`, which the guard maps to `500`, not `403`, if anyone used it. |
| `destroySessionFromRequest()` | `src/lib/auth/session.ts:91-108` | nothing | Logout uses `logoutUser()` instead (`src/app/api/auth/logout/route.ts:14`). |
| `hashPassword()` | `src/lib/auth/password.ts:16-19` | nothing in `src/` | **Correction:** the file header says `prisma/seed.ts` calls it (`src/lib/auth/password.ts:5`). The seed has its own copy (`prisma/seed.ts:7-9`). If the two drift, seeded users cannot log in. |

These were found with a repo-wide search for each name (by reading).

## Findings

Each finding has evidence and a fix sketch. All of them come from reading the cited lines; none was executed (see [How the claims in this folder were checked](README.md#how-the-claims-in-this-folder-were-checked)).

**A1. `INGESTOR` cannot use the dashboard: redirect loop.**
- `/dashboard` calls `requirePageSession("view_metrics")` (`src/app/dashboard/page.tsx:6`). A session without the permission is redirected to `/dashboard` (`src/lib/auth/session.ts:84-86`), which is the same page.
- Login always pushes to `/dashboard` (`src/components/forms/login-form.tsx:43`), and `/` sends every signed-in user there (`src/app/page.tsx:7`).
- `hasPermission("INGESTOR", "view_metrics")` is false because `rolePermissions.INGESTOR` is `["manage_jobs", "ingest_events"]` (`src/lib/auth/permissions.ts:23`), so line 85 always fires for this role.
- Fix sketch: redirect to the first item of `getNavigationItems(session.role)` (`src/lib/auth/permissions.ts:37-60`), which is `/dashboard/jobs` for `INGESTOR`, or to a neutral page.

**A2. Deactivated users keep their sessions.**
- `getSessionFromToken()` builds the session from `sessionRecord.user` without reading `isActive` (`src/lib/auth/session.ts:51-58`).
- `findSessionByTokenHash()` includes the whole user row (`src/repositories/session-repository.ts:31-40`), so `isActive` is available; it is simply never compared. Only login filters on it (`src/repositories/user-repository.ts:18-24`).
- Fix sketch: return `null` when `!sessionRecord.user.isActive`, or delete the user's sessions in the same transaction that deactivates them.

**A3. Malformed JSON returns `500` with a parser message.**
- See the error table above. Fix sketch: in each catch block, map `SyntaxError` to `400 INVALID_JSON`, and stop echoing `error.message` for unknown errors (`src/lib/http/route-guards.ts:65`), because Prisma error messages can include table and column names.

**A4. The internal job route is reachable by any `manage_jobs` session.**
- See the section above. Fix sketch: shared secret for machine callers, or a dedicated permission.

**A5. Last-admin protection can be raced.**
- `countActiveAdmins()` (`src/repositories/user-repository.ts:41-48`) is a plain `COUNT`. Two transactions demoting two different admins each see 2 admins and both commit. They touch different rows, so neither blocks the other.
- Sequentially the rule holds: the second demotion counts 1 and gets `409 LAST_ADMIN_PROTECTION` (`src/services/user-service.ts:42-48`). Concurrently, each transaction's `COUNT` sees only committed rows, so both can see 2.
- Fix sketch: run the transaction at `Serializable` isolation, or lock the admin rows first (`SELECT ... FROM "User" WHERE role = 'ADMIN' FOR UPDATE`) before counting.

**A6. `ingest_events`, `assertPermission`, `destroySessionFromRequest` and the app copy of `hashPassword` are dead.** (by reading)
- See the table above. Fix sketch: delete them, or wire `ingest_events` to something real.

**A7. Login has no rate limit or lockout.** (by reading)
- `loginUser()` writes a `LOGIN_FAILURE` audit row and throws (`src/services/auth-service.ts:29-38`). Nothing counts failures. The scrypt cost slows each guess, but nothing stops repeated guesses.

**A8. The admin panel is shown by role, not permission.** (by reading)
- `src/app/dashboard/page.tsx:22` checks `session.role === "ADMIN"`. The API checks `manage_users`. Today only `ADMIN` has `manage_users`, so they agree. If a future role gets `manage_users`, the panel will stay hidden while the API allows it.

**A9. `PATCH /api/users` sends the password hash to the browser.** (by reading)
- `updateUserRole()` calls `user.update()` with no `select` (`src/repositories/user-repository.ts:50-63`), so Prisma returns every scalar column of `User`, including `passwordHash` (`prisma/schema.prisma:52`).
- `updateDashboardUserRole()` returns that object unchanged (`src/services/user-service.ts:51`, `:66`), and the route returns it with `jsonSuccess(user)` (`src/app/api/users/route.ts:21-27`).
- Compare `listUsers()` (`src/repositories/user-repository.ts:27-39`), which uses an explicit `select` and leaves the hash out. The two read paths for the same entity disagree.
- Impact: only admins can call `PATCH`, but the hash then sits in browser memory, DevTools, and any proxy or log that captures response bodies. With the static salt in `src/lib/auth/password.ts:14`, identical passwords produce identical hashes, so one leaked hash of `password123` identifies every account with that password.
- Fix sketch: add the same `select` as `listUsers()` to `updateUserRole()`, and add a route test that asserts `passwordHash` is absent from the response.

**A10. One static salt for every password.** (by reading)
- `PASSWORD_SALT` is the constant `"admin-analytics-salt"` (`src/lib/auth/password.ts:14`) and the seed repeats it (`prisma/seed.ts:7-9`). scrypt is a good choice, but without a per-user salt two users with the same password have the same stored hash, and a precomputed table for this one salt works against every row.
- Fix sketch: generate a random salt per user and store it in the hash string, for example `scrypt:<salt>:<hash>`, and keep accepting the old `demo:` prefix until every user has logged in again.

Things checked and **not** found:
- No "headerless admin" default. A request without the cookie gets `null` from `getSessionFromToken()` (`src/lib/auth/session.ts:41-43`) and then `401` from the guard (`src/lib/http/route-guards.ts:35-37`).
- No IDOR on saved views for reading: non-admins are scoped to own rows plus shared rows (`src/repositories/metric-view-repository.ts:46-56`). There is no update or delete endpoint yet, so there is nothing else to scope.

## Debugging scenarios

| Symptom | Likely cause | Where to look |
| --- | --- | --- |
| Browser shows "too many redirects" right after an `ingestor@example.com` login | A1 | `src/app/dashboard/page.tsx:6`, `src/lib/auth/session.ts:84-86` |
| Every API call returns `401` right after a successful login | Cookie not sent or not stored. `secure` is on when `NODE_ENV=production` (`src/app/api/auth/login/route.ts:20`), so plain `http://` in production drops it. | Browser cookie jar, `src/lib/auth/session.ts:61-67` |
| A user you just deactivated is still clicking around | A2 | `src/lib/auth/session.ts:47-58` |
| A user you just demoted still sees an old nav item | The nav comes from the session the layout loaded for that render (`src/app/dashboard/layout.tsx:9`). The API is already using the new role. Reload the page. | `src/lib/auth/session.ts:56` |
| `POST` returns `500` with "Expected property name..." | Client sent invalid JSON (A3) | Request body; `src/lib/http/route-guards.ts:62-66` |
| Ingestion returns `401 INVALID_SOURCE_KEY` | Key unknown, or source `DISABLED` | `src/repositories/event-source-repository.ts:18-28` |
| Ingestion returns `400` | Zod rejected the body: key shorter than 8, country not 2 letters, revenue negative or over 100,000, metadata value not a string, number, or boolean | `src/lib/validation/event-schemas.ts:13-22` |
| `403` on `/api/users` for an analyst | Expected. Only `ADMIN` has `manage_users`. | `src/lib/auth/permissions.ts:13-25` |
| Role change returns `409 LAST_ADMIN_PROTECTION` | You are demoting the only active admin | `src/services/user-service.ts:38-48` |

## Tests worth adding, tied to findings

| Finding | Test | Layer |
| --- | --- | --- |
| A1 | `requirePageSession("view_metrics")` with an `INGESTOR` session must not redirect to `/dashboard` | `src/lib/auth/session.ts` with `next/navigation` mocked |
| A2 | `getSessionFromToken()` returns `null` when the user is inactive | same file, `session-repository` mocked |
| A3 | Guarded `POST /api/jobs/aggregation` with body `"{bad"` returns `400` | route, session mocked as in `src/app/api/users/route.test.ts:10-12` |
| A4 | Process-next with an `INGESTOR` session returns `403` once the permission is narrowed | route |
| A5 | Two parallel demotions against a real PostgreSQL test database leave at least one admin | integration |
| A9 | `PATCH /api/users` response `data` has no `passwordHash` key | route, with `user-service` mocked to return a full row, or an integration test |
| Gate table | One `401` and one `403` case per guarded route | route |
