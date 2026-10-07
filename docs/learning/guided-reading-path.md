# Guided Reading Path

## Step 1 — src/types/auth.ts
**Why read this:** It defines the system-wide role and permission vocabulary.
**What to look for:** `UserRole`, `Permission`, and `AppSession`.
**What to trace:** Read `src/lib/auth/permissions.ts` next, then `src/lib/auth/session.ts`.
**What a junior would likely miss:** Roles are not permissions; the permission map is the real access-control contract.

## Step 2 — src/lib/auth/permissions.ts
**Why read this:** This is the centralized RBAC map.
**What to look for:** `rolePermissions`, `hasPermission()`, and `getNavigationItems()`.
**What to trace:** The map is consumed by `src/lib/http/route-guards.ts` and `src/components/dashboard/dashboard-shell.tsx`.
**What a junior would likely miss:** Hiding a nav item is not security unless the route guard checks the same permission.

## Step 3 — src/lib/auth/session.ts
**Why read this:** It shows how session cookies become authenticated request context.
**What to look for:** `hashSessionToken()`, `getRequestSession()`, and `requirePageSession()`.
**What to trace:** Follow calls into `src/repositories/session-repository.ts` and into API/page consumers.
**What a junior would likely miss:** Cookie values are never trusted directly; the stored lookup key is the hash.

## Step 4 — src/lib/http/route-guards.ts
**Why read this:** Every protected API route depends on this file.
**What to look for:** The sequence inside `withRouteGuard()`: session lookup, permission check, Zod/AppError handling.
**What to trace:** Open `src/app/api/users/route.ts` and `src/app/api/jobs/aggregation/route.ts`.
**What a junior would likely miss:** Error normalization is part of the API contract, not just convenience.

## Step 5 — src/lib/validation/event-schemas.ts
**Why read this:** It is the cleanest example of the Zod boundary.
**What to look for:** The bounded metadata shape and country normalization.
**What to trace:** Follow it into `src/app/api/events/route.ts` and then `src/services/event-ingestion-service.ts`.
**What a junior would likely miss:** Analytics payloads are not exempt from strict validation just because they feel "flexible."

## Step 6 — src/services/event-ingestion-service.ts
**Why read this:** It is a short service that still shows proper sequencing: authenticate source, write event, log action.
**What to look for:** `ingestAnalyticsEvent()`.
**What to trace:** Downstream calls into `src/repositories/event-source-repository.ts`, `src/repositories/analytics-event-repository.ts`, and `src/repositories/audit-log-repository.ts`.
**What a junior would likely miss:** The source key check happens before persistence, not as an afterthought.

## Step 7 — src/services/aggregation-job-state.ts
**Why read this:** It makes the job status machine explicit and testable.
**What to look for:** `allowedAggregationTransitions` and `assertAggregationJobTransition()`.
**What to trace:** See `src/services/aggregation-job-service.ts` and `src/services/aggregation-job-state.test.ts`.
**What a junior would likely miss:** Workflow rules belong in code, not just in operator expectations.

## Step 8 — src/services/aggregation-job-service.ts
**Why read this:** This is the load-bearing async workflow in the app.
**What to look for:** `enqueueDailyAggregationJob()` and `processNextQueuedAggregationJob()`.
**What to trace:** Follow repository calls into `src/repositories/aggregation-job-repository.ts`, `src/repositories/analytics-event-repository.ts`, and `src/repositories/daily-metric-rollup-repository.ts`.
**What a junior would likely miss:** Claiming queued work and replacing rollups are separate correctness boundaries.

## Step 9 — src/repositories/analytics-event-repository.ts
**Why read this:** It shows both straightforward writes and a raw SQL summary query.
**What to look for:** `createAnalyticsEvent()` and `summarizeEventsForUtcDay()`.
**What to trace:** See the callers in `src/services/event-ingestion-service.ts` and `src/services/aggregation-job-service.ts`.
**What a junior would likely miss:** Repository files are where query-shape performance decisions become visible.

## Step 10 — src/repositories/metric-view-repository.ts
**Why read this:** It contains the user-level isolation rule for saved views.
**What to look for:** The `where` clause inside `listMetricViewsVisibleToSession()`.
**What to trace:** Read `src/services/metric-view-service.ts` and `src/repositories/metric-view-repository.test.ts`.
**What a junior would likely miss:** "Single tenant" still requires owner scoping when data should stay private between users.

## Step 11 — src/app/api/users/route.ts
**Why read this:** It is the clearest admin-only endpoint in the codebase.
**What to look for:** How little logic stays in the route after the guard and Zod parse are in place.
**What to trace:** Follow `PATCH` into `src/lib/validation/user-schemas.ts` and `src/services/user-service.ts`.
**What a junior would likely miss:** Good route handlers are boring because policy lives elsewhere.

## Step 12 — src/components/dashboard/dashboard-overview.tsx
**Why read this:** It shows the frontend staying thin over the service-backed API.
**What to look for:** `useMetricOverview()` and `useMetricTrends()` instead of embedded business logic.
**What to trace:** Open `src/hooks/use-dashboard-metrics.ts`, then the two metrics routes under `src/app/api/metrics`.
**What a junior would likely miss:** Client components should name and present metrics, not reinvent the calculations.

## Step 13 — src/app/dashboard/page.tsx and the other dashboard pages
**Why read this:** Pages have their own permission gates, separate from the API.
**What to look for:** `requirePageSession("view_metrics")` (`:6`) and the role check `session.role === "ADMIN"` (`:22`). Compare with `src/app/dashboard/events/page.tsx:5`, `jobs/page.tsx:5`, `views/page.tsx:5`.
**What to trace:** `requirePageSession()` in `src/lib/auth/session.ts:77-89`. Note where each redirect goes.
**What a junior would likely miss:** The "no permission" redirect target is `/dashboard`, and `/dashboard` itself has a permission gate. A role without `view_metrics` loops forever. That is a real bug today for `INGESTOR` (see [auth finding A1](../architecture/auth-and-permissions.md#findings)).

## Step 14 — src/app/api/internal/jobs/process-next/route.ts and scripts/process-queued-jobs.ts
**Why read this:** These are the two ways work leaves the queue.
**What to look for:** The route uses the same guard and permission as the public enqueue route (`:5-7`). The script passes `actorUserId: null` (`scripts/process-queued-jobs.ts:5-7`).
**What to trace:** Back into `processNextQueuedAggregationJob()` and the claim at `src/services/aggregation-job-service.ts:83-97`.
**What a junior would likely miss:** "Internal" in a URL is a name, not a protection. And when the script runs, `updatedById` is filled with the job's creator (`:91`), not with "system".

## Check your understanding

Answer each question from the code before reading the answer. The answers were checked against the files cited. Nothing was executed.

| Step | Question | Answer |
| --- | --- | --- |
| 1 | How many roles and permissions exist? | 4 roles and 6 permissions (`src/types/auth.ts:1-12`). |
| 2 | Which permissions does `INGESTOR` have, and which nav items does it see? | `manage_jobs`, `ingest_events`; only Jobs (`src/lib/auth/permissions.ts:23`, `:37-60`). |
| 2 | Which permission is granted but never checked anywhere? | `ingest_events`. No route or service reads it. |
| 3 | What is stored in the database: the cookie value or its hash? | The SHA-256 hash (`src/lib/auth/session.ts:28-30`, `:45`). |
| 3 | How long does a session last, and where is expiry enforced? | 14 days (`:22`); enforced when reading (`:47`), not by cleanup. |
| 3 | Is a deactivated user's existing session rejected? | No. `isActive` is not checked (`:51-58`). |
| 4 | What status does a guarded route return for a body that is not JSON? | `500`, because `SyntaxError` is not `ZodError` (`src/lib/http/route-guards.ts:62-66`). |
| 4 | Which line makes a thrown error inside the handler reach the `catch`? | `return await handler(...)` (`:47`). |
| 5 | What happens to `country: "us"`? | It is accepted and stored as `"US"` (`src/lib/validation/event-schemas.ts:18`). |
| 5 | Is there a limit on how many metadata keys an event may have? | No (`:21`). |
| 6 | Is the source-key check inside the write transaction? | No. It runs before `prisma.$transaction` (`src/services/event-ingestion-service.ts:27-33`). |
| 7 | How many of the 16 possible job transitions are legal? | Four (`src/services/aggregation-job-state.ts:13-18`). |
| 8 | What actually prevents two processors from running the same job? | The `status: "QUEUED"` condition in `updateMany` and the `count !== 1` check (`src/services/aggregation-job-service.ts:84-97`) (by reading). |
| 8 | What prevents two queued jobs for the same date? | Only a JavaScript check outside a transaction (`:32-45`). It can be raced (by reading). |
| 9 | What time window does the summary SQL use? | `occurredAt >= start AND occurredAt < start + 1 day` in UTC (`src/repositories/analytics-event-repository.ts:97-98`; window built at `src/services/aggregation-job-service.ts:125-126`). |
| 10 | What does an `ADMIN` see in the saved-view list? | Every view, including other users' private ones (`where: undefined`, `src/repositories/metric-view-repository.ts:47-49`). |
| 11 | What does `PATCH /api/users` return when demoting the only active admin? | `409 LAST_ADMIN_PROTECTION` (`src/services/user-service.ts:42-48`). |
| 12 | Which date range does the overview use by default? | Today minus 7 days to today, as `YYYY-MM-DD` strings (`src/lib/utils/metric-filter.ts:31-41`). |
| 13 | Where does an `ANALYST` land after login, and can they see the user admin panel? | `/dashboard`; no, the panel is only rendered for `ADMIN` (`src/app/dashboard/page.tsx:22`). |
| 14 | Can an `INGESTOR` trigger job processing? | Yes, through the UI on `/dashboard/jobs` or by calling the route directly; the route only requires `manage_jobs` (`src/app/api/internal/jobs/process-next/route.ts:6`). |
| 14 | What does `PATCH /api/users` send back after a role change? | The full `User` row, including `passwordHash`, because `updateUserRole()` has no `select` (`src/repositories/user-repository.ts:55-62`). See auth finding A9. |

## Reading rungs

If you only have an hour, read in this order and stop at any rung:

1. **Rung 1 (15 min):** `src/types/auth.ts`, `src/lib/auth/permissions.ts`. You can now say who may do what.
2. **Rung 2 (15 min):** `src/lib/http/route-guards.ts`, `src/lib/auth/session.ts:38-89`. You can now say how a request becomes a session and what status codes come back.
3. **Rung 3 (20 min):** `src/services/aggregation-job-service.ts` with `src/repositories/aggregation-job-repository.ts` side by side. You can now explain the claim and its gaps.
4. **Rung 4 (10 min):** `prisma/schema.prisma:101-134`. You can now say which job and rollup rules the database enforces and which it does not.
