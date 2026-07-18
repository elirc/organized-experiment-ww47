# Mid-Level Engineer Guide

## Full-Stack Architecture Diagram

```text
Browser UI
  LoginForm, DashboardShell, DashboardOverview, JobsPanel
  [src/components/forms/login-form.tsx:16-94]
  [src/components/dashboard/dashboard-shell.tsx:20-124]
  [src/components/dashboard/dashboard-overview.tsx:15-103]
  [src/components/dashboard/jobs-panel.tsx:21-105]
        |
React Query hooks and fetch envelope
  [src/hooks/use-dashboard-metrics.ts:24-40]
  [src/hooks/use-jobs.ts:20-59]
  [src/lib/http/client.ts:1-33]
        |
Next.js App Router REST routes
  [src/app/api/metrics/overview/route.ts:6-14]
  [src/app/api/jobs/aggregation/route.ts:9-30]
        |
Route guard, validation, auth, response helpers
  [src/lib/http/route-guards.ts:27-69]
  [src/lib/validation/metric-schemas.ts:13-42]
  [src/lib/auth/session.ts:38-89]
  [src/lib/http/api-response.ts:3-32]
        |
Services
  [src/services/metric-query-service.ts:23-100]
  [src/services/aggregation-job-service.ts:27-208]
        |
Repositories
  [src/repositories/daily-metric-rollup-repository.ts:27-95]
  [src/repositories/analytics-event-repository.ts:19-101]
        |
PostgreSQL via Prisma schema
  [prisma/schema.prisma:47-161]
```

## Type System Deep Dive

Roles and permissions use literal inference. The array is the source of truth, and the type is derived from it [src/types/auth.ts:1-14].

```ts
// src/types/auth.ts:1-14
export const userRoles = ["ADMIN", "ANALYST", "INGESTOR", "VIEWER"] as const;
// "as const" means TypeScript sees literal strings, not generic string[].
export type UserRole = (typeof userRoles)[number];
// UserRole becomes "ADMIN" | "ANALYST" | "INGESTOR" | "VIEWER".

export const permissions = [
  "view_metrics",
  "view_raw_events",
  "create_metric_views",
  "manage_jobs",
  "manage_users",
  "ingest_events",
] as const;
export type Permission = (typeof permissions)[number];
```

API clients use a discriminated envelope, so success and failure have different shapes [src/lib/http/client.ts:1-13]. The server mirrors that with `jsonSuccess` and `jsonError` [src/lib/http/api-response.ts:3-32].

The most important type mismatch to watch is dates. The browser filter type stores dates as strings [src/lib/utils/metric-filter.ts:3-9], query strings transport them [src/lib/utils/metric-filter.ts:11-29], and the server coerces them into `Date` values [src/lib/validation/metric-schemas.ts:13-19].

## State Management Deep Dive

This app uses React Query for server state, not Redux or local global stores. The query client is created once in a client provider with 30 seconds of stale time and no refetch on window focus [src/components/providers/query-provider.tsx:10-33].

Important state: aggregation jobs.

```ts
// src/hooks/use-jobs.ts:20-59
export function useAggregationJobs() {
  return useQuery({
    queryKey: ["aggregation-jobs"], // Cache identity for job history.
    queryFn: () => fetchJson<AggregationJob[]>("/api/jobs/aggregation"),
  });
}

export function useProcessNextJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      fetchJson<{ processedJob: AggregationJob | null }>(
        "/api/internal/jobs/process-next",
        { method: "POST", body: JSON.stringify({}) },
      ),
    onSuccess: async () => {
      // Processing changes job status and can change rollup-backed metrics.
      await queryClient.invalidateQueries({ queryKey: ["aggregation-jobs"] });
      await queryClient.invalidateQueries({ queryKey: ["metric-overview"] });
      await queryClient.invalidateQueries({ queryKey: ["metric-trends"] });
    },
  });
}
```

The analogy: the dashboard is a control room. React Query is the wall of monitors. Mutations are operator actions, and invalidations tell the monitors which readings are now stale.

## API Contract Map

- `POST /api/auth/login`: body `{ email, password }`, validates with `loginSchema`, returns user data and sets the session cookie [src/app/api/auth/login/route.ts:9-25] [src/lib/validation/auth-schemas.ts:13-16].
- `POST /api/auth/logout`: resolves current session, deletes session token hash, clears cookie [src/app/api/auth/logout/route.ts:5-29].
- `POST /api/events`: machine ingestion, validates event payload, resolves source key, writes raw event [src/app/api/events/route.ts:7-32] [src/services/event-ingestion-service.ts:17-68].
- `GET /api/events/recent`: requires `view_raw_events`, returns 25 recent raw events [src/app/api/events/recent/route.ts:5-11] [src/services/event-query-service.ts:13-15].
- `GET /api/metrics/overview`: requires `view_metrics`, parses filter query params, returns totals and top events [src/app/api/metrics/overview/route.ts:6-14] [src/services/metric-query-service.ts:23-67].
- `GET /api/metrics/trends`: requires `view_metrics`, returns daily trend rows [src/app/api/metrics/trends/route.ts:6-14] [src/services/metric-query-service.ts:69-100].
- `GET/POST /api/metric-views`: requires `create_metric_views`, lists visible views or creates a session-owned saved view [src/app/api/metric-views/route.ts:9-26].
- `GET/POST /api/jobs/aggregation`: requires `manage_jobs`, lists jobs or enqueues a target date [src/app/api/jobs/aggregation/route.ts:9-30].
- `POST /api/internal/jobs/process-next`: requires `manage_jobs`, processes one queued job [src/app/api/internal/jobs/process-next/route.ts:5-16].
- `GET/PATCH /api/users`: requires `manage_users`, lists users or updates role [src/app/api/users/route.ts:9-29].

## Component Interaction Map

`DashboardPage` requires `view_metrics` and renders `DashboardOverview`; it only renders `UserAdminPanel` for admin sessions [src/app/dashboard/page.tsx:5-25]. `DashboardOverview` calls `useMetricOverview` and `useMetricTrends` [src/components/dashboard/dashboard-overview.tsx:15-31]. `DashboardShell` builds navigation from the session role [src/components/dashboard/dashboard-shell.tsx:27-31] and renders links from `getNavigationItems` [src/components/dashboard/dashboard-shell.tsx:58-72].

`JobsPage` requires `manage_jobs` and renders `JobsPanel` [src/app/dashboard/jobs/page.tsx:4-20]. `JobsPanel` calls three job hooks [src/components/dashboard/jobs-panel.tsx:21-27], so it owns date input state, mutation triggers, and job table rendering [src/components/dashboard/jobs-panel.tsx:38-100].

`MetricViewsPage` requires `create_metric_views` and renders `MetricViewsPanel` [src/app/dashboard/views/page.tsx:4-20]. `MetricViewsPanel` owns name and visibility form state [src/components/dashboard/metric-views-panel.tsx:17-21] and sends default filters when creating a view [src/components/dashboard/metric-views-panel.tsx:49-58].

## Full-Stack Feature Trace: Process Next Job

1. UI action: the operator clicks "Process next queued job" in `JobsPanel` [src/components/dashboard/jobs-panel.tsx:58-65].
2. Hook mutation: `useProcessNextJob` posts `{}` to `/api/internal/jobs/process-next` [src/hooks/use-jobs.ts:42-53].
3. Guarded route: the route requires `manage_jobs` and passes `session.userId` to the service [src/app/api/internal/jobs/process-next/route.ts:5-16].
4. Session and permission: `withRouteGuard` resolves the session and rejects missing or unauthorized sessions [src/lib/http/route-guards.ts:31-45].
5. Claim: the service finds the oldest queued job and marks it running only if it is still queued [src/services/aggregation-job-service.ts:74-99].
6. Aggregate: the service summarizes raw events for the UTC day [src/services/aggregation-job-service.ts:125-130] [src/repositories/analytics-event-repository.ts:82-100].
7. Persist: the service replaces rollups for that date, then marks the job succeeded and writes an audit log [src/services/aggregation-job-service.ts:131-172].
8. Failure path: on error, the service marks the job failed and records the error in both job and audit log [src/services/aggregation-job-service.ts:175-205].
9. Response: the route returns `{ processedJob }` through `jsonSuccess` [src/app/api/internal/jobs/process-next/route.ts:12-15].
10. UI update: the hook invalidates job history, overview metrics, and trends [src/hooks/use-jobs.ts:54-58].

## Diff Reading Exercise

Hypothetical change: "Add a new role called `SUPPORT` that can view raw events but cannot manage jobs."

Review order:

1. Check `src/types/auth.ts`: the role union must include `SUPPORT` [src/types/auth.ts:1-3].
2. Check `src/lib/auth/permissions.ts`: `rolePermissions` must define `SUPPORT`, or permission lookup will fail [src/lib/auth/permissions.ts:13-25].
3. Check `prisma/schema.prisma`: the Prisma `UserRole` enum must include `SUPPORT`, or database writes cannot store the role [prisma/schema.prisma:10-15].
4. Check `src/lib/validation/user-schemas.ts`: admin role updates must accept the new role if the UI can assign it [src/lib/validation/user-schemas.ts:13-16].
5. Check seed data if support needs a demo user [prisma/seed.ts:80-112].
6. Check tests around route permissions, especially protected admin routes [src/app/api/users/route.test.ts:19-28].

Strong review question: does this role need dashboard navigation, API authorization, seed data, tests, and migration handling, or only TypeScript changes?

## Non-Obvious Architectural Patterns

- Services own invariants, repositories own database calls. Last-admin protection lives in `user-service`, while `user-repository` just counts and updates users [src/services/user-service.ts:31-67] [src/repositories/user-repository.ts:41-62].
- Transactions are composed through optional `DbClient` parameters, so audit logs and domain writes can commit together [src/types/db.ts:1-3] [src/services/auth-service.ts:44-65].
- Saved view ownership is derived from the session in the service, then enforced during listing in the repository [src/services/metric-view-service.ts:37-45] [src/repositories/metric-view-repository.ts:42-69].
- The job queue is not an external queue; it is a database table plus state machine [prisma/schema.prisma:117-134] [src/services/aggregation-job-state.ts:13-37].

## Mid-Level Socratic Checkpoint

1. Why is the route handler not the right place for duplicate job detection?
2. Why does `useProcessNextJob` invalidate metric queries?
3. Which layer converts a source key into a source id?
4. Why does the rollup replacement delete before create?
5. What is the difference between `view_metrics` and `view_raw_events`?
6. How would you trace a stale dashboard number from UI to database?
7. What bug could happen if `MetricView` listing forgot `ownerUserId`?
8. Why does the route guard catch `ZodError`?

## How to Self-Grade

Strong answers mention service invariants [src/services/aggregation-job-service.ts:31-45], cache invalidation after rollup-changing mutations [src/hooks/use-jobs.ts:54-58], source-key lookup [src/services/event-ingestion-service.ts:27-31], idempotent replacement [src/repositories/daily-metric-rollup-repository.ts:27-56], permission mapping [src/lib/auth/permissions.ts:13-60], the UI-hook-route-service-repository trace [src/components/dashboard/dashboard-overview.tsx:15-31] [src/app/api/metrics/overview/route.ts:6-14] [src/services/metric-query-service.ts:23-67], private view isolation [src/repositories/metric-view-repository.ts:46-56], and central validation error handling [src/lib/http/route-guards.ts:51-56].

