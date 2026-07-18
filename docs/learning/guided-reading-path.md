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
