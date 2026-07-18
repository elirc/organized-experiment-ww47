# Concepts Demonstrated

## Service layer
Where to look: `src/services/aggregation-job-service.ts` — `enqueueDailyAggregationJob()` and `processNextQueuedAggregationJob()` apply product rules instead of letting routes or repositories improvise them.
Also see: `src/services/user-service.ts` for invariant enforcement around the last active admin.
Risk if wrong: Business rules get duplicated across routes and eventually diverge.

## Repository pattern
Where to look: `src/repositories/analytics-event-repository.ts` — `createAnalyticsEvent()` and `summarizeEventsForUtcDay()` isolate query shape from the service layer.
Also see: `src/repositories/metric-view-repository.ts` for owner-aware query scoping.
Risk if wrong: Database access leaks into routes and UI-adjacent code, making refactors and reviews much harder.

## Zod validation boundary
Where to look: `src/lib/validation/event-schemas.ts` — `eventIngestionSchema` validates the ingestion contract before `ingestAnalyticsEvent()` runs.
Also see: `src/lib/validation/metric-schemas.ts` for query-string parsing in `parseMetricFilterSearchParams()`.
Risk if wrong: Bad external input reaches services and causes latent failures in jobs or reporting.

## Auth/session flow
Where to look: `src/lib/auth/session.ts` — `getRequestSession()` and `requirePageSession()` resolve and enforce the authenticated browser session.
Also see: `src/services/auth-service.ts` for `loginUser()` and `logoutUser()`.
Risk if wrong: Expired or forged cookies become valid application sessions.

## Role-based access control
Where to look: `src/lib/auth/permissions.ts` — `rolePermissions` and `hasPermission()` define the access contract.
Also see: `src/lib/http/route-guards.ts` for `withRouteGuard()`, which enforces the contract at the API boundary.
Risk if wrong: Protected endpoints become reachable by the wrong role even if the UI hides the link.

## Status/state transitions
Where to look: `src/services/aggregation-job-state.ts` — `assertAggregationJobTransition()` codifies legal job transitions.
Also see: `src/services/aggregation-job-service.ts` for the real transition calls during queue processing.
Risk if wrong: Retries and manual reprocessing produce corrupt or contradictory job histories.

## Audit logging
Where to look: `src/repositories/audit-log-repository.ts` — `createAuditLog()` is the append-only writer.
Also see: `src/services/auth-service.ts`, `src/services/event-ingestion-service.ts`, and `src/services/user-service.ts` for call sites.
Risk if wrong: Operational incidents lose actor/context detail and become much harder to investigate.

## Background job design
Where to look: `src/services/aggregation-job-service.ts` — `processNextQueuedAggregationJob()` separates queue claim, aggregation work, and terminal status update.
Also see: `scripts/process-queued-jobs.ts` for the non-HTTP worker entry point.
Risk if wrong: Two processors can claim the same job or partially-written rollups can survive failures.

## Single-tenant isolation by owner
Where to look: `src/repositories/metric-view-repository.ts` — `listMetricViewsVisibleToSession()` scopes non-admin users to their own rows plus shared views.
Also see: `src/services/metric-view-service.ts` for ownership derivation on create.
Risk if wrong: One user's private saved view leaks to another user inside the same organization.

## Future multi-tenancy seam
Where to look: `src/lib/auth/session.ts` — `AppSession` resolution is the natural place a future `tenantId` would enter every request, and `src/repositories/metric-view-repository.ts` already shows the style of explicit scoping the rest of the repositories would need.
Also see: `docs/architecture/auth-and-permissions.md` for the specific tenantization steps.
Risk if wrong: Tenant expansion later becomes a dangerous rewrite instead of an additive change.
