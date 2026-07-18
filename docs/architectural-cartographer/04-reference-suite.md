# Architecture Reference Suite

## Doc 1: Junior Onboarding Guide

Start by running the documented setup: copy `.env.example`, configure PostgreSQL, install dependencies, push schema, seed data, and run the dev server [README.md:19-26] [.env.example:1]. The app is an Admin Analytics Dashboard with Next.js, TypeScript, PostgreSQL, Prisma, Tailwind, Zod, React Query, and REST APIs [README.md:1-12].

First files:

- `prisma/schema.prisma` for the domain [prisma/schema.prisma:47-161].
- `src/app/page.tsx` for the first redirect [src/app/page.tsx:4-8].
- `src/app/dashboard/layout.tsx` for the protected dashboard shell [src/app/dashboard/layout.tsx:4-12].
- `src/components/dashboard/dashboard-overview.tsx` for the main dashboard UI [src/components/dashboard/dashboard-overview.tsx:15-103].
- `src/lib/http/route-guards.ts` for protected API behavior [src/lib/http/route-guards.ts:27-69].

Read the app like an analytics pipeline: source key -> raw event -> aggregation job -> daily rollup -> dashboard view [src/services/event-ingestion-service.ts:27-68] [src/services/aggregation-job-service.ts:125-174] [src/services/metric-query-service.ts:23-100].

## Doc 2: Mid-Level Architecture Guide

The frontend is split into server pages that check sessions and client panels that fetch data. Example: `DashboardPage` requires `view_metrics` and renders `DashboardOverview` [src/app/dashboard/page.tsx:5-25], while `DashboardOverview` uses metric hooks [src/components/dashboard/dashboard-overview.tsx:15-31].

The backend is split into routes, validation, guards, services, and repositories. Example: the job enqueue route validates a target date [src/app/api/jobs/aggregation/route.ts:17-24], the guard enforces `manage_jobs` [src/lib/http/route-guards.ts:35-45], the service rejects duplicate open jobs [src/services/aggregation-job-service.ts:31-45], and the repository creates the queued row [src/repositories/aggregation-job-repository.ts:18-32].

The database model is relational and broad: users, sessions, sources, raw events, rollups, jobs, saved views, and audit logs [prisma/schema.prisma:47-161]. The core reporting choice is precomputed rollups, not raw scans for dashboard cards [src/services/metric-query-service.ts:23-100].

## Doc 3: Senior Ownership Guide

Protect these invariants:

- A session token is opaque to the browser and hashed before database lookup [src/lib/auth/session.ts:24-45].
- Permissions are checked server-side even when navigation hides links [src/components/dashboard/dashboard-shell.tsx:58-72] [src/lib/http/route-guards.ts:35-45].
- The last active admin cannot be demoted [src/services/user-service.ts:38-49].
- Metric views must be owner-scoped unless the user is admin [src/repositories/metric-view-repository.ts:46-56].
- Rollup reruns must replace target-date rows, not append [src/repositories/daily-metric-rollup-repository.ts:27-56].
- Job transitions must be legal [src/services/aggregation-job-state.ts:13-37].

Technical debt register:

- Static demo password salt [src/lib/auth/password.ts:13-18].
- No checked-in PostgreSQL container/bootstrap beyond `.env.example` and README commands [README.md:19-26] [.env.example:1].
- Limited tests compared with workflow risk [src/app/api/users/route.test.ts:14-29] [src/services/aggregation-job-state.test.ts:9-14].
- No real external queue; job processing is route/script driven [src/app/api/internal/jobs/process-next/route.ts:5-16] [scripts/process-queued-jobs.ts:4-26].

## Doc 4: Code Review Guide

Review order:

1. Schema: if durable data changes, check Prisma models and indexes [prisma/schema.prisma:47-161].
2. Permissions: if access changes, check role mapping and route guards [src/lib/auth/permissions.ts:13-60] [src/lib/http/route-guards.ts:27-69].
3. Validation: if input changes, check Zod schemas [src/lib/validation/event-schemas.ts:13-22] [src/lib/validation/metric-schemas.ts:13-42].
4. Service invariants: check transactions, actor ids, ownership, and safety checks [src/services/metric-view-service.ts:37-63] [src/services/user-service.ts:31-67].
5. Repository queries: check selects, filters, ordering, and transaction client support [src/repositories/analytics-event-repository.ts:49-69] [src/repositories/daily-metric-rollup-repository.ts:58-95].
6. Client hooks: check query keys and invalidation [src/hooks/use-jobs.ts:20-59].
7. UI states: check loading, error, empty, and disabled states [src/components/dashboard/dashboard-overview.tsx:19-31] [src/components/dashboard/jobs-panel.tsx:50-65].
8. Tests: check that risk increased with coverage [src/repositories/metric-view-repository.test.ts:24-43].

## Doc 5: Debugging Guide

Stale metric number:

1. Confirm UI data source in `DashboardOverview` [src/components/dashboard/dashboard-overview.tsx:15-31].
2. Confirm query URL in `useMetricOverview` or `useMetricTrends` [src/hooks/use-dashboard-metrics.ts:24-40].
3. Confirm filter parsing in the route [src/app/api/metrics/overview/route.ts:6-14].
4. Confirm rollup math in service [src/services/metric-query-service.ts:23-100].
5. Confirm database filter and ordering in repository [src/repositories/daily-metric-rollup-repository.ts:58-95].
6. Confirm the latest aggregation job ran successfully [src/services/aggregation-job-service.ts:146-174].

Permission bug:

1. Check role mapping [src/lib/auth/permissions.ts:13-25].
2. Check navigation visibility [src/lib/auth/permissions.ts:37-60].
3. Check server page guard [src/app/dashboard/events/page.tsx:4-6].
4. Check API route guard [src/app/api/events/recent/route.ts:5-11].
5. Add or update a test like the admin route test [src/app/api/users/route.test.ts:19-28].

## Doc 6: Change Playbook

To add a dashboard feature:

1. Identify durable data in `prisma/schema.prisma` if needed [prisma/schema.prisma:47-161].
2. Add or update repository queries [src/repositories/daily-metric-rollup-repository.ts:58-95].
3. Add service logic that returns UI-ready data [src/services/metric-query-service.ts:23-100].
4. Add validation for inputs [src/lib/validation/metric-schemas.ts:13-42].
5. Add guarded route handlers [src/app/api/metrics/overview/route.ts:6-14].
6. Add or update a hook with query key and invalidation strategy [src/hooks/use-dashboard-metrics.ts:24-40].
7. Render the UI with loading and error states [src/components/dashboard/dashboard-overview.tsx:19-31].
8. Add tests at the riskiest layer [src/lib/validation/event-schemas.test.ts:8-22] [src/repositories/metric-view-repository.test.ts:24-43].

## Doc 7: Interview Walkthrough

Talk track:

"This is a production-style admin analytics dashboard. Machines ingest events through a source-key protected REST endpoint, and operators run daily aggregation jobs to convert raw events into rollup rows. The dashboard reads those rollups through guarded metric APIs and renders them in React Query-powered client panels. Auth is local session-cookie auth with role-to-permission mapping, and sensitive workflows write audit logs." Evidence: stack and product purpose [README.md:1-17], ingestion [src/app/api/events/route.ts:7-32], job processing [src/services/aggregation-job-service.ts:71-206], metric reads [src/services/metric-query-service.ts:23-100], auth and permissions [src/lib/auth/session.ts:38-89] [src/lib/auth/permissions.ts:13-60], and audit logging [src/repositories/audit-log-repository.ts:19-48].

Architecture strengths to mention: consistent route-service-repository layering [src/app/api/users/route.ts:9-29] [src/services/user-service.ts:22-67] [src/repositories/user-repository.ts:18-71], centralized route guards [src/lib/http/route-guards.ts:27-69], and idempotent rollup replacement [src/repositories/daily-metric-rollup-repository.ts:27-56].

Tradeoffs to mention: database-backed job processing is easy to inspect but not a full worker queue [src/app/api/internal/jobs/process-next/route.ts:5-16], and demo password hashing needs production hardening [src/lib/auth/password.ts:13-39].

