# Reading Map

## Mental Model

This app is an operations dashboard for analytics data: machines send raw events, operators queue daily rollup jobs, the backend turns raw events into daily metric rows, and authenticated users view metrics, raw events, jobs, users, and saved reporting presets according to role permissions [README.md:1-17] [prisma/schema.prisma:74-161] [src/lib/auth/permissions.ts:13-60].

## Top 10 Files to Read in Order

1. `README.md`
   - Why now: It states the stack, setup, product purpose, and architectural choice of Prisma plus REST [README.md:1-26].
   - Understand first: This is a PostgreSQL-backed Next.js app, not a static dashboard [README.md:7-12].
   - Explain after reading: Why REST route files make RBAC and request flow traceable in this repo [README.md:14-17].

2. `prisma/schema.prisma`
   - Why now: It names the durable domain objects and their relationships [prisma/schema.prisma:47-161].
   - Understand first: Raw events and rollups are separate tables [prisma/schema.prisma:84-115].
   - Explain after reading: Why `AggregationJobRun` has status and actor relationships [prisma/schema.prisma:117-134].

3. `src/app/layout.tsx`
   - Why now: It is the app-wide root that installs fonts, global CSS, and `QueryProvider` [src/app/layout.tsx:1-37].
   - Understand first: App Router layouts wrap route segments.
   - Explain after reading: Why client-side query state can exist under a server-rendered root [src/app/layout.tsx:32-33] [src/components/providers/query-provider.tsx:10-33].

4. `src/app/dashboard/layout.tsx`
   - Why now: It is the protected dashboard gate [src/app/dashboard/layout.tsx:4-12].
   - Understand first: Server components can redirect before the client shell renders [src/lib/auth/session.ts:77-89].
   - Explain after reading: How a session reaches `DashboardShell` [src/app/dashboard/layout.tsx:9-11].

5. `src/lib/auth/permissions.ts`
   - Why now: It shows roles, permissions, and navigation visibility in one file [src/lib/auth/permissions.ts:13-60].
   - Understand first: UI visibility and API authorization are related but separate.
   - Explain after reading: Why `VIEWER` can create metric views but cannot view raw events [src/lib/auth/permissions.ts:22-24].

6. `src/lib/http/route-guards.ts`
   - Why now: Most protected API routes use this shared wrapper [src/lib/http/route-guards.ts:27-69].
   - Understand first: A route handler receives a `Request`, but guarded handlers also receive a session [src/lib/http/route-guards.ts:18-21].
   - Explain after reading: How the guard handles unauthenticated, unauthorized, validation, domain, and unknown errors [src/lib/http/route-guards.ts:35-66].

7. `src/components/dashboard/dashboard-overview.tsx`
   - Why now: It shows the read-side dashboard surface [src/components/dashboard/dashboard-overview.tsx:15-103].
   - Understand first: Components render loading, error, and data states [src/components/dashboard/dashboard-overview.tsx:19-31].
   - Explain after reading: Which UI blocks depend on overview data and which depend on trend data [src/components/dashboard/dashboard-overview.tsx:35-99].

8. `src/hooks/use-dashboard-metrics.ts`
   - Why now: It bridges UI components to HTTP APIs through typed React Query hooks [src/hooks/use-dashboard-metrics.ts:11-40].
   - Understand first: Query keys must change when filters change [src/hooks/use-dashboard-metrics.ts:24-39].
   - Explain after reading: Why the hook uses URL search params instead of sending a request body [src/lib/utils/metric-filter.ts:11-29].

9. `src/services/aggregation-job-service.ts`
   - Why now: It is the core write-side workflow [src/services/aggregation-job-service.ts:27-208].
   - Understand first: Durable jobs protect operational work from being just a button click [prisma/schema.prisma:117-134].
   - Explain after reading: How claiming, aggregation, replacement, completion, failure, and audit logging fit together [src/services/aggregation-job-service.ts:71-205].

10. `src/repositories/analytics-event-repository.ts`
    - Why now: It shows raw event persistence and aggregation SQL [src/repositories/analytics-event-repository.ts:19-101].
    - Understand first: Prisma can still run raw SQL when aggregation requires database-native grouping [src/repositories/analytics-event-repository.ts:87-100].
    - Explain after reading: Why the aggregation groups by UTC day, event, source, and country [src/repositories/analytics-event-repository.ts:87-100].

## The 3 Most Important Data Flows

1. Login and dashboard entry: `LoginForm` posts credentials [src/components/forms/login-form.tsx:23-45], the login route validates and sets a cookie [src/app/api/auth/login/route.ts:9-25], the auth service verifies password and creates a session [src/services/auth-service.ts:23-77], and dashboard pages require the session [src/app/dashboard/layout.tsx:4-12].

2. Dashboard metrics read: `DashboardOverview` calls metric hooks [src/components/dashboard/dashboard-overview.tsx:15-31], hooks fetch REST endpoints [src/hooks/use-dashboard-metrics.ts:24-40], routes parse query filters and require `view_metrics` [src/app/api/metrics/overview/route.ts:6-14], services reduce rollups into UI-ready totals [src/services/metric-query-service.ts:23-67], and repositories query rollups [src/repositories/daily-metric-rollup-repository.ts:58-95].

3. Daily aggregation job: `JobsPanel` enqueues or processes work [src/components/dashboard/jobs-panel.tsx:21-65], hooks call job APIs and invalidate caches [src/hooks/use-jobs.ts:27-59], routes require `manage_jobs` [src/app/api/jobs/aggregation/route.ts:9-30], the service claims a queued job and replaces rollups [src/services/aggregation-job-service.ts:71-174], and rollup persistence deletes then recreates rows for the target date [src/repositories/daily-metric-rollup-repository.ts:27-56].

## Pre-Reading Checklist

1. Can I identify which files run on the server and which run in the browser?
2. Can I explain why `"use client"` appears in hooks and panels [src/hooks/use-users.ts:1-4]?
3. Can I name the database table that stores raw events [prisma/schema.prisma:84-99]?
4. Can I name the table that stores dashboard-friendly aggregates [prisma/schema.prisma:101-115]?
5. Can I describe where permissions are defined [src/lib/auth/permissions.ts:13-60]?
6. Can I describe where route authorization is enforced [src/lib/http/route-guards.ts:27-69]?
7. Can I describe where API responses get their `{ ok, data/error }` shape [src/lib/http/api-response.ts:3-32]?
8. Can I explain why repositories accept an optional transaction client [src/types/db.ts:1-3]?
9. Can I find the local seed users [prisma/seed.ts:80-112]?
10. Can I run the documented setup commands [README.md:19-26]?

## Red Flags Checklist

- A route returning raw data without `jsonSuccess` or `jsonError` would violate the API envelope pattern [src/lib/http/api-response.ts:3-32].
- A protected API route not wrapped with `withRouteGuard` should be questioned unless it is the login/logout or machine ingestion boundary [src/lib/http/route-guards.ts:27-69] [src/app/api/events/route.ts:7-32].
- A service that trusts `ownerUserId` from the client would violate the saved-view ownership pattern [src/services/metric-view-service.ts:23-63].
- A metric query that scans raw events for dashboard cards would conflict with the rollup design [src/app/dashboard/page.tsx:15-18] [src/services/metric-query-service.ts:23-100].
- A job processor that appends rollups without deleting the previous date risks double-counting [src/repositories/daily-metric-rollup-repository.ts:27-56].
- A role change path without last-admin protection risks lockout [src/services/user-service.ts:38-49].
- A new role added to `types/auth.ts` but not mapped in `permissions.ts` would break the authorization model [src/types/auth.ts:1-14] [src/lib/auth/permissions.ts:13-60].
- A new mutation hook that does not invalidate relevant query keys can leave the UI stale [src/hooks/use-jobs.ts:54-58].
- A raw SQL aggregation without matching schema indexes should trigger a performance review [src/repositories/analytics-event-repository.ts:87-100] [prisma/schema.prisma:97-98].
- A test that mocks away the permission guard while testing a protected route may miss the most important behavior [src/app/api/users/route.test.ts:19-28].

