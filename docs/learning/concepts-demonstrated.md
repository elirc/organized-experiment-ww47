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

## Conditional update as a work claim
Where to look: `src/services/aggregation-job-service.ts` — `updateMany({ where: { id, status: "QUEUED" } })` and the `count !== 1` check (`:83-97`).
Also see: `src/repositories/aggregation-job-repository.ts:50-59` for the unlocked `findFirst` that picks the candidate.
Risk if wrong: Without the status condition, two processors that read the same row would both mark it `RUNNING` and both aggregate. Only the caller whose `updateMany` returns `count: 1` continues (`:95-97`).

## Check-then-act (and where it is not safe)
Where to look: `src/services/aggregation-job-service.ts:32-47` — read all jobs, check for an open one, then insert. The read and the insert are not in one transaction, and no unique index backs the rule.
Also see: `src/services/user-service.ts:31-51`, where the count and the update are in one transaction, which still does not help at READ COMMITTED because the two racing transactions update different rows.
Risk if wrong: Duplicate open jobs, or zero admins. Both follow from reading the order of the reads and writes. Compare with the claim above, which is safe because the check and the write are the same SQL statement.

## Idempotent replacement
Where to look: `src/repositories/daily-metric-rollup-repository.ts:27-56` — `deleteMany` for the date, then `createMany`, inside the caller's transaction (`src/services/aggregation-job-service.ts:131-145`).
Also see: `prisma/schema.prisma:113`, the compound unique that turns an accidental double insert into an error instead of double counting.
Risk if wrong: Re-running a day would add its totals again.

## Error normalization at the boundary
Where to look: `src/lib/http/route-guards.ts:51-66` maps `ZodError` to `400` and `AppError` to its own status.
Also see: `src/lib/http/app-error.ts:1-18` for the error type services throw.
Risk if wrong: Clients cannot tell bad input from server failure. **Gap:** `SyntaxError` from `request.json()` is not mapped, so invalid JSON is reported as `500`.

## Where the concepts above are incomplete

The original entries describe the concepts correctly. These notes record where the implementation stops short, so a reader does not over-learn from it.

| Concept | Gap | Evidence |
| --- | --- | --- |
| Auth/session flow | Session lookup ignores `User.isActive` | `src/lib/auth/session.ts:51-58` |
| Role-based access control | `ingest_events` is defined and granted but never checked; the `/dashboard` page gate loops for `INGESTOR` | `src/lib/auth/permissions.ts:20-23`; `src/app/dashboard/page.tsx:6` |
| Status/state transitions | The service's guard calls use literal states and cannot fail; the terminal updates do not check the current status in SQL | `src/services/aggregation-job-service.ts:146`, `:177`; `src/repositories/aggregation-job-repository.ts:72-77` |
| Background job design | No timeout or recovery for a job stuck in `RUNNING`; the "internal" route has no protection beyond `manage_jobs` | `src/services/aggregation-job-state.ts:15`; `src/app/api/internal/jobs/process-next/route.ts:5-7` |
| Audit logging | Rejected ingestion keys write no audit row; the worker script writes `actorUserId: null` | `src/services/event-ingestion-service.ts:29-31`; `scripts/process-queued-jobs.ts:5-7` |
| Zod validation boundary | Metric filters accept inverted ranges and missing dates (missing becomes 1970); metadata has no size limit | `src/lib/validation/metric-schemas.ts:13-19`; `src/lib/validation/event-schemas.ts:21` |
