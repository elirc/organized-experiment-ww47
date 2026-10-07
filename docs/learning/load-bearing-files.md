# Load-Bearing Files

## src/lib/http/route-guards.ts
- What it does: Normalizes protected API flow with session lookup, permission checks, and consistent error responses.
- What calls it: `src/app/api/users/route.ts`, `src/app/api/jobs/aggregation/route.ts`, `src/app/api/metric-views/route.ts`, `src/app/api/metrics/*/route.ts`, `src/app/api/events/recent/route.ts`.
  **Correction:** the list leaves out `src/app/api/internal/jobs/process-next/route.ts:5`, which also uses `withRouteGuard`. That makes 7 route files and 10 handlers behind the guard. The three routes that do not use it are login, logout, and event ingestion.
- What it calls: `src/lib/auth/session.ts`, `src/lib/auth/permissions.ts`, `src/lib/http/api-response.ts`.
- What would break or become insecure if this file were wrong: Protected endpoints would drift into inconsistent or missing auth checks.
- What a junior engineer would likely miswrite here: Handling `403` in the UI only and letting the route keep executing server-side logic.

## src/lib/auth/session.ts
- What it does: Turns session cookies into authenticated `AppSession` objects and gates dashboard pages.
- What calls it: `src/lib/http/route-guards.ts`, `src/app/dashboard/layout.tsx`, `src/app/page.tsx`, auth routes.
- What it calls: `src/repositories/session-repository.ts`, `next/headers`, `next/navigation`.
- What would break or become insecure if this file were wrong: Expired or forged cookies could become valid sessions.
- What a junior engineer would likely miswrite here: Storing or comparing raw session tokens in the database.

## src/services/aggregation-job-service.ts
- What it does: Owns queueing, claiming, processing, success/failure transitions, and audit logging for rollups.
- What calls it: `src/app/api/jobs/aggregation/route.ts`, `src/app/api/internal/jobs/process-next/route.ts`, `scripts/process-queued-jobs.ts`.
- What it calls: `src/services/aggregation-job-state.ts`, `src/repositories/aggregation-job-repository.ts`, `src/repositories/analytics-event-repository.ts`, `src/repositories/daily-metric-rollup-repository.ts`, `src/repositories/audit-log-repository.ts`.
- What would break or become insecure if this file were wrong: Jobs could double-run, skip transitions, or write inconsistent rollups.
- What a junior engineer would likely miswrite here: Updating job state optimistically without a claim step tied to the current database status.

## src/repositories/analytics-event-repository.ts
- What it does: Writes raw events and runs the summary query used by the job processor.
- What calls it: `src/services/event-ingestion-service.ts`, `src/services/aggregation-job-service.ts`, `src/services/event-query-service.ts`.
- What it calls: Prisma client and `Prisma.sql`.
- What would break or become insecure if this file were wrong: Ingestion would persist malformed data or rollups would compute incorrect daily totals.
- What a junior engineer would likely miswrite here: Fetching more columns than needed or writing a summary query with the wrong time window.

## src/repositories/metric-view-repository.ts
- What it does: Stores saved metric views and scopes them by owner/shared visibility.
- What calls it: `src/services/metric-view-service.ts`.
- What it calls: Prisma metric view queries.
- What would break or become insecure if this file were wrong: Private saved views would leak between users.
- What a junior engineer would likely miswrite here: Forgetting the `ownerUserId` predicate for non-admin sessions.

## src/services/auth-service.ts
- What it does: Handles login and logout plus related audit logging.
- What calls it: `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`.
- What it calls: `src/lib/auth/password.ts`, `src/lib/auth/session.ts`, `src/repositories/user-repository.ts`, `src/repositories/session-repository.ts`, `src/repositories/audit-log-repository.ts`.
- What would break or become insecure if this file were wrong: Account enumeration, invalid session creation, or missing auth audit trails.
- What a junior engineer would likely miswrite here: Returning different failure messages for unknown email versus bad password.

## src/services/user-service.ts
- What it does: Owns role changes and last-admin protection.
- What calls it: `src/app/api/users/route.ts`.
- What it calls: `src/repositories/user-repository.ts`, `src/repositories/audit-log-repository.ts`.
- What would break or become insecure if this file were wrong: Operators could remove the final admin or change roles without auditability.
- What a junior engineer would likely miswrite here: Treating role updates as a single repository write instead of an invariant-enforced workflow.

## prisma/schema.prisma
- What it does: Defines the relational contract the rest of the application assumes.
- What calls it: Prisma Client generation, all repositories, `prisma/seed.ts`.
- What it calls: PostgreSQL through Prisma's datasource.
- What would break or become insecure if this file were wrong: Repository assumptions about relations, uniqueness, and enum values would stop matching the database.
- What a junior engineer would likely miswrite here: Omitting the unique/index constraints that make auth and reporting queries safe and fast.

## src/lib/auth/permissions.ts
- What it does: Maps each role to its permissions (`:13-25`) and builds the role-aware nav (`:37-60`).
- What calls it: `src/lib/http/route-guards.ts:13`, `src/lib/auth/session.ts:15`, `src/components/dashboard/dashboard-shell.tsx:16`. It is imported by both server and client code, so it must stay free of server-only imports.
- What it calls: Nothing but the types in `src/types/auth.ts`.
- What would break or become insecure if this file were wrong: Every guarded route and every page gate reads this one table. One wrong entry opens or closes an endpoint everywhere.
- What a junior engineer would likely miswrite here: Adding a role to `src/types/auth.ts` and `prisma/schema.prisma:10-15` but not here. `Record<UserRole, Permission[]>` makes that a compile error, which is the point of the type.
- Known gaps: `ingest_events` is granted but never checked; `assertPermission()` is never called (`:31-35`).

## src/services/aggregation-job-state.ts
- What it does: Lists the legal job transitions (`:13-18`) and throws `AppError(409)` for anything else (`:22-37`).
- What calls it: `src/services/aggregation-job-service.ts:81`, `:146`, `:177`, and its test.
- What it calls: `src/lib/http/app-error.ts`.
- What would break or become insecure if this file were wrong: Less than its position suggests. The service calls it with literal or just-checked states, so it never throws at runtime today. The claim's `WHERE status = 'QUEUED'` (`src/services/aggregation-job-service.ts:84-87`) does the real work.
- What a junior engineer would likely miswrite here: Assuming a passing transition check means the database row is in that state.

## src/app/dashboard/page.tsx (and the page gate in src/lib/auth/session.ts:77-89)
- What it does: The landing page every signed-in user is sent to (`src/app/page.tsx:7`, `src/components/forms/login-form.tsx:43`).
- What calls it: Next.js routing.
- What it calls: `requirePageSession("view_metrics")` (`:6`), `DashboardOverview`, and `UserAdminPanel` for admins (`:21-22`).
- What would break or become insecure if this file were wrong: Every role without `view_metrics` is locked out. That is the case today for `INGESTOR`, who is redirected from `/dashboard` to `/dashboard` in a loop.
- What a junior engineer would likely miswrite here: Choosing a "permission denied" redirect target that is itself permission-gated.

## src/app/api/internal/jobs/process-next/route.ts
- What it does: Runs one queued aggregation job synchronously inside the HTTP request.
- What calls it: `useProcessNextJob()` (`src/hooks/use-jobs.ts:42-59`).
- What it calls: `withRouteGuard({ permission: "manage_jobs" })`, then `processNextQueuedAggregationJob()`.
- What would break or become insecure if this file were wrong: Anyone with `manage_jobs` (`ADMIN`, `INGESTOR`) can run aggregation as often as they like. There is no other protection despite the `internal` path segment.
- What a junior engineer would likely miswrite here: Treating a path name as an access control.

## Blast radius summary

| If this file changes... | ...these behaviors change | Tests that would notice today |
| --- | --- | --- |
| `src/lib/http/route-guards.ts` | Status codes and auth for 10 handlers | `src/app/api/users/route.test.ts` (one case) |
| `src/lib/auth/permissions.ts` | Every API and page gate, plus nav | `route.test.ts` for `VIEWER` only |
| `src/lib/auth/session.ts` | Who is signed in, expiry, page redirects | none |
| `src/services/aggregation-job-service.ts` | Job claiming, rollups, job audit rows | none |
| `src/repositories/daily-metric-rollup-repository.ts` | Every dashboard number | none |
| `src/repositories/metric-view-repository.ts` | Saved-view privacy | `metric-view-repository.test.ts` (non-admin case) |
| `src/lib/validation/event-schemas.ts` | What ingestion accepts | `event-schemas.test.ts` (one case) |
| `prisma/schema.prisma` | Everything | none (no schema tests, no migrations) |

## Header comments that are wrong

Most `src/` files start with a "What calls it / What it calls" header. These were checked against a repo-wide search; three are wrong:

| File | Header says | Actually |
| --- | --- | --- |
| `src/lib/validation/job-schemas.ts:5` | used by the process-next route | The route imports nothing from it. `processQueuedJobsSchema` (`:17-19`) is unused. |
| `src/lib/auth/password.ts:5` | called by `prisma/seed.ts` | The seed has its own copy (`prisma/seed.ts:7-9`). `hashPassword()` is unused in the app. |
| `src/repositories/analytics-event-repository.ts:5` | called by ingestion and aggregation services | Also called by `src/services/event-query-service.ts:11-14`. |
