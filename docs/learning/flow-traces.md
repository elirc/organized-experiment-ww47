# Flow Traces

## Flow: Browser login
1. `src/app/login/page.tsx` — renders `LoginForm`.
2. `src/components/forms/login-form.tsx` — submits `POST /api/auth/login`.
3. `src/app/api/auth/login/route.ts` — `POST()` parses `loginSchema` and calls `loginUser()`.
4. `src/lib/validation/auth-schemas.ts` — `loginSchema.parse()`.
5. `src/services/auth-service.ts` — `loginUser()` verifies credentials and creates a session token.
6. `src/repositories/user-repository.ts` — `findActiveUserByEmail()` loads the user.
7. `src/lib/auth/password.ts` — `verifyPassword()` compares the submitted password to the stored hash.
8. `src/repositories/session-repository.ts` — `createSessionRecord()` stores the hashed token.
9. `src/repositories/audit-log-repository.ts` — `createAuditLog()` records `LOGIN_SUCCESS`.
10. Returns `{ ok: true, data: { user } }` and sets the session cookie.

## Flow: Event ingestion happy path
1. External client calls `POST /api/events`.
2. `src/app/api/events/route.ts` — `POST()` parses the ingestion payload.
3. `src/lib/validation/event-schemas.ts` — `eventIngestionSchema.parse()`.
4. `src/services/event-ingestion-service.ts` — `ingestAnalyticsEvent()` resolves the event source and opens a transaction.
5. `src/repositories/event-source-repository.ts` — `findActiveEventSourceByKey()` authenticates the source key.
6. `src/repositories/analytics-event-repository.ts` — `createAnalyticsEvent()` writes the raw event.
7. `src/repositories/audit-log-repository.ts` — `createAuditLog()` records `EVENT_INGESTED`.
8. Returns `201` with the created event summary.

## Flow: Create saved metric view
1. `src/app/dashboard/views/page.tsx` — renders `MetricViewsPanel`.
2. `src/components/dashboard/metric-views-panel.tsx` — button click calls `useCreateMetricView().mutate()`.
3. `src/hooks/use-metric-views.ts` — posts to `POST /api/metric-views`.
4. `src/app/api/metric-views/route.ts` — `POST` runs through `withRouteGuard({ permission: "create_metric_views" })`.
5. `src/lib/http/route-guards.ts` — `withRouteGuard()` resolves the session and enforces the permission.
6. `src/lib/validation/metric-schemas.ts` — `metricViewCreateSchema.parse()`.
7. `src/services/metric-view-service.ts` — `createSavedMetricView()` derives `ownerUserId` from `session.userId`.
8. `src/repositories/metric-view-repository.ts` — `createMetricView()` writes the record.
9. `src/repositories/audit-log-repository.ts` — `createAuditLog()` records `METRIC_VIEW_CREATED`.
10. Returns `201` with the saved view.

## Flow: Permission rejection on admin users endpoint
1. A low-privilege client calls `GET /api/users`.
2. `src/app/api/users/route.ts` — `GET` is wrapped in `withRouteGuard({ permission: "manage_users" })`.
3. `src/lib/http/route-guards.ts` — `getRequestSession()` resolves the session.
4. `src/lib/auth/session.ts` — `getRequestSession()` returns the authenticated role.
5. `src/lib/auth/permissions.ts` — `hasPermission()` returns `false` for `VIEWER` or `ANALYST`.
6. `src/lib/http/route-guards.ts` — returns `403 FORBIDDEN`.
7. `src/services/user-service.ts` is never called.
8. Returns `{ ok: false, error: { code: "FORBIDDEN" } }`.

## Flow: Process next queued aggregation job
1. `src/app/dashboard/jobs/page.tsx` — renders `JobsPanel`.
2. `src/components/dashboard/jobs-panel.tsx` — operator clicks "Process next queued job".
3. `src/hooks/use-jobs.ts` — posts to `POST /api/internal/jobs/process-next`.
4. `src/app/api/internal/jobs/process-next/route.ts` — calls `processNextQueuedAggregationJob()`.
5. `src/lib/http/route-guards.ts` — verifies the `manage_jobs` permission.
6. `src/services/aggregation-job-service.ts` — `processNextQueuedAggregationJob()` finds the next queued job, claims it, and computes the UTC window.
7. `src/services/aggregation-job-state.ts` — `assertAggregationJobTransition("QUEUED", "RUNNING")`.
8. `src/repositories/aggregation-job-repository.ts` — `findNextQueuedAggregationJob()` reads the queue and `updateAggregationJob()` persists `RUNNING`.
9. `src/repositories/analytics-event-repository.ts` — `summarizeEventsForUtcDay()` groups raw events for the day.
10. `src/repositories/daily-metric-rollup-repository.ts` — `replaceDailyRollupsForDate()` replaces the target date's rollups.
11. `src/services/aggregation-job-state.ts` — `assertAggregationJobTransition("RUNNING", "SUCCEEDED")`.
12. `src/repositories/audit-log-repository.ts` — `createAuditLog()` records `JOB_COMPLETED`.
13. Returns `{ ok: true, data: { processedJob } }`.
