# Architectural Cartographer Journal

## First-Pass Mental Model

This repository is a single Next.js App Router app with server-rendered page gates, client-side dashboard panels, React Query data hooks, REST route handlers, service-layer business rules, repository-layer Prisma access, and a PostgreSQL schema that models users, sessions, event sources, raw analytics events, daily rollups, aggregation jobs, metric views, and audit logs [README.md:7-17] [prisma/schema.prisma:47-161].

The core product loop is: an event source writes raw events through an ingestion API [src/app/api/events/route.ts:7-32], a job processes raw events into daily rollups [src/services/aggregation-job-service.ts:71-206], dashboard APIs read rollups [src/app/api/metrics/overview/route.ts:6-14], and client panels render the results with React Query [src/components/dashboard/dashboard-overview.tsx:15-103].

## Important Discoveries

- The app uses npm scripts for development, build, lint, tests, Prisma generation, schema push, seeding, and one-off job processing [package.json:5-17].
- Setup is documented in the root README and `.env.example` supplies only `DATABASE_URL`, so local operation depends on an external PostgreSQL database [README.md:19-26] [.env.example:1].
- Auth is local session-cookie auth, not OAuth or a third-party provider: login validates credentials [src/app/api/auth/login/route.ts:9-25], creates a session record [src/services/auth-service.ts:41-65], stores a hashed token [src/lib/auth/session.ts:24-45], and writes the cookie as `httpOnly` [src/app/api/auth/login/route.ts:17-23].
- Authorization is permission-based even though roles are visible in the UI; role-to-permission mapping lives centrally [src/lib/auth/permissions.ts:13-60], and API routes enforce it through `withRouteGuard` [src/lib/http/route-guards.ts:27-69].
- The dashboard intentionally reads daily rollups instead of raw events, as stated in the dashboard page copy [src/app/dashboard/page.tsx:15-18] and implemented by metric services reading `DailyMetricRollup` rows [src/services/metric-query-service.ts:23-100] [src/repositories/daily-metric-rollup-repository.ts:58-95].
- Background jobs are modeled as durable database rows with explicit transitions [prisma/schema.prisma:117-134] [src/services/aggregation-job-state.ts:13-37].

## Why These Files Became Teaching Anchors

- `prisma/schema.prisma` is the domain map because it names every durable concept: users, sessions, sources, raw events, rollups, jobs, saved views, and audit logs [prisma/schema.prisma:47-161].
- `src/app/layout.tsx` shows global providers and app shell wiring [src/app/layout.tsx:22-37].
- `src/app/dashboard/layout.tsx` shows the protected dashboard boundary [src/app/dashboard/layout.tsx:4-12].
- `src/components/dashboard/dashboard-overview.tsx` is the main read-side UI because it renders metric totals, trends, and top events from hooks [src/components/dashboard/dashboard-overview.tsx:15-103].
- `src/hooks/use-dashboard-metrics.ts` is the cleanest React Query example because it turns filter objects into query strings and cache keys [src/hooks/use-dashboard-metrics.ts:24-40].
- `src/lib/http/route-guards.ts` is the API safety gate because it handles session lookup, permissions, validation errors, app errors, and unknown failures [src/lib/http/route-guards.ts:27-69].
- `src/services/aggregation-job-service.ts` is the richest business workflow because it enqueues, claims, aggregates, replaces rollups, audits success, and records failure [src/services/aggregation-job-service.ts:27-208].
- `src/repositories/analytics-event-repository.ts` shows both ordinary Prisma writes and a raw SQL aggregation query [src/repositories/analytics-event-repository.ts:19-101].

## Where a Junior Might Get Confused

- Next.js pages can be server components while child panels are client components; the `"use client"` directive marks the browser-side files [src/components/dashboard/dashboard-overview.tsx:1-17] [src/app/dashboard/page.tsx:5-25].
- UI navigation hiding is not the security boundary; backend route guards are the boundary [src/components/dashboard/dashboard-shell.tsx:58-72] [src/lib/http/route-guards.ts:35-45].
- `MetricFilterInput` uses strings in the client [src/lib/utils/metric-filter.ts:3-9], while the server validation converts date strings into `Date` values [src/lib/validation/metric-schemas.ts:13-19].
- Prisma repositories accept an optional `DbClient`, which lets services pass transaction clients without duplicating query code [src/types/db.ts:1-3] [src/repositories/user-repository.ts:14-24].

## Where a Mid-Level Engineer Should Slow Down

- React Query cache invalidation after mutations is deliberate: job processing invalidates job, overview, and trends queries because rollup data can change [src/hooks/use-jobs.ts:42-59].
- The job processor uses `updateMany` with both `id` and `status: "QUEUED"` to claim work atomically enough for concurrent processors [src/services/aggregation-job-service.ts:83-97].
- Rollup replacement deletes the target date before creating new rows, making reruns idempotent instead of additive [src/repositories/daily-metric-rollup-repository.ts:27-56].
- Saved metric views are owner-scoped for non-admin sessions and unscoped for admins [src/repositories/metric-view-repository.ts:42-69].

## Where a Senior Engineer Should Be Skeptical

- The ingestion route is not protected by session RBAC; it relies on source keys validated by `findActiveEventSourceByKey`, which is appropriate for machine ingestion but should be monitored and rotated like credentials [src/app/api/events/route.ts:7-32] [src/services/event-ingestion-service.ts:27-31].
- The password salt is static and the comments call the flow demo-oriented, so production hardening would need per-password salts, stronger password policy, and secret management [src/lib/auth/password.ts:13-39].
- `parseMetricFilterSearchParams` does not enforce `startDate <= endDate`, which can produce empty or confusing metric results [src/lib/validation/metric-schemas.ts:30-42].
- `getMetricTrends` returns map insertion order from sorted rollups rather than applying an explicit final sort; the repository currently orders rollups by date, but a senior engineer would still prefer the service response to own its output ordering [src/repositories/daily-metric-rollup-repository.ts:94-95] [src/services/metric-query-service.ts:69-100].
- The route-level tests cover a few high-risk boundaries, but most service paths and UI states are not tested [src/app/api/users/route.test.ts:14-29] [src/services/aggregation-job-state.test.ts:9-14].

## How to Use Checkpoints

Answer each checkpoint out loud, then grade yourself against the rubric immediately. Strong answers should name files, line ranges, invariants, and failure modes. A weak answer says "the route calls the service"; a strong answer says "`POST /api/jobs/aggregation` validates `targetDate`, passes the actor id from the session, and delegates duplicate-open-job protection to the service" [src/app/api/jobs/aggregation/route.ts:17-30] [src/services/aggregation-job-service.ts:31-45].

