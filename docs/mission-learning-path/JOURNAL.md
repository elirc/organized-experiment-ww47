# Mission Learning Path Journal

## Mission Design Rationale

The missions start at the app heartbeat because the root layout, redirect, and dashboard layout show how all screens become reachable and protected [src/app/layout.tsx:22-37] [src/app/page.tsx:4-8] [src/app/dashboard/layout.tsx:4-12]. They then move into folders, TypeScript, components, routes, props, data fetching, navigation, state, hooks, side effects, API contracts, middleware, full-stack tracing, diff review, composition, architectural critique, performance, security, tests, and Git-story simulation.

## Why This Order

Junior missions build the map: project shape, contracts, simple UI, simple routes, props, data, and navigation [src/app/dashboard/page.tsx:5-25] [src/components/dashboard/recent-events-panel.tsx:15-55] [src/app/api/events/recent/route.ts:5-11]. Mid-level missions connect moving parts: React Query state, hooks, mutations, route guards, services, repositories, and invalidation [src/hooks/use-jobs.ts:20-59] [src/lib/http/route-guards.ts:27-69]. Senior missions ask why the design exists, where it can fail, and how to own it [src/services/aggregation-job-service.ts:71-208] [src/lib/auth/password.ts:13-39].

## Code Paths Chosen

- Login path: small enough to learn quickly, security-relevant enough to matter [src/components/forms/login-form.tsx:16-94] [src/app/api/auth/login/route.ts:9-49] [src/services/auth-service.ts:23-99].
- Dashboard metric path: the clearest read-side trace from UI to rollups [src/components/dashboard/dashboard-overview.tsx:15-103] [src/hooks/use-dashboard-metrics.ts:24-40] [src/services/metric-query-service.ts:23-100].
- Aggregation job path: the richest write-side trace with transactions, state, SQL, audit logs, and cache invalidation [src/components/dashboard/jobs-panel.tsx:21-105] [src/services/aggregation-job-service.ts:27-208].
- Saved metric views: the best ownership and privacy example [src/components/dashboard/metric-views-panel.tsx:17-102] [src/repositories/metric-view-repository.ts:42-69].
- User admin: the clearest RBAC and invariant example [src/app/api/users/route.ts:9-29] [src/services/user-service.ts:31-67].

## Skill Each Tier Develops

- Tier 1: identify entry points, file ownership, types, components, routes, data fetching, and navigation.
- Tier 2: trace state, hooks, side effects, contracts, guards, full-stack feature paths, diffs, composition, and hidden TypeScript behavior.
- Tier 3: reverse-engineer decisions, predict bugs, audit performance/security, write missing tests, and reason about codebase evolution.

## What a Senior Does Differently at Checkpoints

A junior answers "the hook fetches jobs." A senior says "`useProcessNextJob` posts to an internal route, then invalidates job and metric queries because processing a rollup changes both operational state and dashboard data" [src/hooks/use-jobs.ts:42-59]. A junior says "the route checks permission." A senior says "the page guard protects navigation, the route guard protects HTTP access, and the permission map must be consistent across both" [src/app/dashboard/jobs/page.tsx:4-6] [src/app/api/jobs/aggregation/route.ts:9-30] [src/lib/auth/permissions.ts:13-60].

