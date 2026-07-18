# Request Lifecycle

Request: Browser login with email and password
1. `src/app/api/auth/login/route.ts` — parses `loginSchema` from the request body and calls `loginUser()`.
2. `src/lib/validation/auth-schemas.ts` — `loginSchema.parse()` rejects malformed emails or short passwords.
3. `src/services/auth-service.ts` — `loginUser()` verifies the password, creates a session token, and writes audit logs.
4. `src/repositories/user-repository.ts` — `findActiveUserByEmail()` loads the candidate user.
5. `src/repositories/session-repository.ts` — `createSessionRecord()` persists the hashed token.
6. `src/repositories/audit-log-repository.ts` — `createAuditLog()` records `LOGIN_SUCCESS` or `LOGIN_FAILURE`.
7. Returns `200` with `{ ok: true, data: { user } }` and sets the `admin_analytics_session` cookie.

Request: Source system ingests one analytics event
1. `src/app/api/events/route.ts` — reads JSON and calls `eventIngestionSchema.parse()`.
2. `src/lib/validation/event-schemas.ts` — validates `sourceKey`, `eventName`, `occurredAt`, `country`, and bounded metadata.
3. `src/services/event-ingestion-service.ts` — `ingestAnalyticsEvent()` resolves the source key before persistence.
4. `src/repositories/event-source-repository.ts` — `findActiveEventSourceByKey()` rejects disabled or unknown sources.
5. `src/repositories/analytics-event-repository.ts` — `createAnalyticsEvent()` writes the raw event.
6. `src/repositories/audit-log-repository.ts` — `createAuditLog()` records `EVENT_INGESTED`.
7. Returns `201` with `{ ok: true, data: { id, sourceName, eventName, occurredAt } }`.

Request: Admin enqueues a daily aggregation job
1. `src/app/api/jobs/aggregation/route.ts` — `POST` runs inside `withRouteGuard({ permission: "manage_jobs" })`.
2. `src/lib/http/route-guards.ts` — `withRouteGuard()` resolves the session through `getRequestSession()` and blocks non-authorized roles.
3. `src/lib/validation/job-schemas.ts` — `enqueueAggregationJobSchema.parse()` coerces `targetDate`.
4. `src/services/aggregation-job-service.ts` — `enqueueDailyAggregationJob()` normalizes the date, checks for existing open jobs, and creates a queued job.
5. `src/repositories/aggregation-job-repository.ts` — `listAggregationJobs()` and `createQueuedAggregationJob()` read queue state and persist the new run.
6. `src/repositories/audit-log-repository.ts` — `createAuditLog()` records `JOB_ENQUEUED`.
7. Returns `201` with `{ ok: true, data: job }`.

Request: Admin processes the next queued job
1. `src/app/api/internal/jobs/process-next/route.ts` — calls `processNextQueuedAggregationJob()`.
2. `src/lib/http/route-guards.ts` — `withRouteGuard()` ensures only `manage_jobs` roles can trigger processing.
3. `src/services/aggregation-job-service.ts` — `processNextQueuedAggregationJob()` claims the next queued row, computes the UTC window, and applies success or failure transitions.
4. `src/services/aggregation-job-state.ts` — `assertAggregationJobTransition()` enforces `QUEUED -> RUNNING -> SUCCEEDED|FAILED`.
5. `src/repositories/aggregation-job-repository.ts` — `findNextQueuedAggregationJob()` and `updateAggregationJob()` manage queue state.
6. `src/repositories/analytics-event-repository.ts` — `summarizeEventsForUtcDay()` reads raw events into grouped daily summaries.
7. `src/repositories/daily-metric-rollup-repository.ts` — `replaceDailyRollupsForDate()` replaces the target bucket atomically inside the transaction.
8. Returns `200` with `{ ok: true, data: { processedJob } }`.

Request: Viewer tries to read admin users and gets rejected
1. `src/app/api/users/route.ts` — `GET` is wrapped with `withRouteGuard({ permission: "manage_users" })`.
2. `src/lib/http/route-guards.ts` — `getRequestSession()` resolves the session and `hasPermission()` checks the viewer role.
3. `src/lib/auth/permissions.ts` — `rolePermissions` does not grant `manage_users` to `VIEWER`.
4. Request is rejected before `src/services/user-service.ts` or `src/repositories/user-repository.ts` are called.
5. Returns `403` with `{ ok: false, error: { code: "FORBIDDEN", message } }`.
