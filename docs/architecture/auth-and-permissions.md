# Auth And Permissions

## Auth flows

- Browser session auth starts in `src/app/api/auth/login/route.ts` when `POST` parses `loginSchema`, then `src/services/auth-service.ts` runs `loginUser()` to verify the password and create a hashed session record. The cookie name comes from `SESSION_COOKIE_NAME` in `src/lib/auth/session.ts`.
- Session verification happens in `src/lib/auth/session.ts` inside `getRequestSession()` for APIs and `requirePageSession()` for pages. Both paths resolve the cookie token, hash it with `hashSessionToken()`, and look up the stored record through `src/repositories/session-repository.ts`.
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
- `VIEWER`
  Can view metrics and create personal/shared metric views, but cannot inspect raw events or admin jobs.

## Ownership and data isolation

- Private saved metric views are scoped in `src/repositories/metric-view-repository.ts` inside `listMetricViewsVisibleToSession()`. For non-admin users the Prisma `where` clause only allows `ownerUserId = session.userId` or `visibility = "SHARED"`.
- Ownership for new saved views is derived in `src/services/metric-view-service.ts` inside `createSavedMetricView()`, which always sets `ownerUserId` from `session.userId` instead of trusting client input.
- Last-admin protection lives in `src/services/user-service.ts` inside `updateDashboardUserRole()`. Before demoting an admin, it calls `countActiveAdmins()` from `src/repositories/user-repository.ts`.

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
