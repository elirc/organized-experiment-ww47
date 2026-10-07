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
   **Correction:** `RUNNING` is persisted by `tx.aggregationJobRun.updateMany({ where: { id, status: "QUEUED" } })` directly in the service (`src/services/aggregation-job-service.ts:83-93`), not by `updateAggregationJob()`. That conditional `where` is what makes the claim safe. `updateAggregationJob()` writes only the terminal state (`:148-157`). Also, steps 4 and 5 are in the other order at runtime: the guard (step 5) runs before the route body calls the service (step 4) (`src/lib/http/route-guards.ts:33-50`).
9. `src/repositories/analytics-event-repository.ts` — `summarizeEventsForUtcDay()` groups raw events for the day.
10. `src/repositories/daily-metric-rollup-repository.ts` — `replaceDailyRollupsForDate()` replaces the target date's rollups.
11. `src/services/aggregation-job-state.ts` — `assertAggregationJobTransition("RUNNING", "SUCCEEDED")`.
12. `src/repositories/audit-log-repository.ts` — `createAuditLog()` records `JOB_COMPLETED`.
13. Returns `{ ok: true, data: { processedJob } }`.

The flows above are happy paths. The flows below are the failure and edge paths, each traced line by line. None of them was executed for this review; each step is read from the cited line. [How the claims were checked](../architecture/README.md#how-the-claims-in-this-folder-were-checked) lists small experiments that would confirm the riskiest ones.

## Flow: Browser login with a wrong password
1. `src/components/forms/login-form.tsx` — posts `{ email, password }` (`:28-34`).
2. `src/app/api/auth/login/route.ts` — `loginSchema.parse()` passes if the email is valid and the password is 8-128 characters (`src/lib/validation/auth-schemas.ts:13-16`).
3. `src/services/auth-service.ts` — `findActiveUserByEmail()` returns the user; `verifyPassword()` returns `false` (`:27-29`).
4. `src/repositories/audit-log-repository.ts` — `LOGIN_FAILURE` with `detail.email` and no actor (`src/services/auth-service.ts:30-36`). This write is not in a transaction and always happens before the throw.
5. `AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.")` (`:38`), mapped by the route's own catch (`src/app/api/auth/login/route.ts:33-35`).
6. The form shows `payload.error.message` (`src/components/forms/login-form.tsx:38-41`).
Same response for an unknown email or a deactivated user, so the endpoint does not reveal which accounts exist. A 7-character password gets `400 INVALID_INPUT` instead, before any lookup.

## Flow: Signed-in INGESTOR opens the app
1. `src/components/forms/login-form.tsx` — `router.push("/dashboard")` (`:43`).
2. `src/app/dashboard/layout.tsx` — `requirePageSession()` passes (`:9`).
3. `src/app/dashboard/page.tsx` — `requirePageSession("view_metrics")` (`:6`).
4. `src/lib/auth/session.ts` — `INGESTOR` lacks `view_metrics`, so `redirect("/dashboard")` (`:84-86`).
5. Back to step 2. The browser eventually reports too many redirects.
The nav the shell would have shown contains only Jobs (`src/lib/auth/permissions.ts:37-60`), but the shell never renders. Typing `/dashboard/jobs` works, because that page requires `manage_jobs` (`src/app/dashboard/jobs/page.tsx:5`).

## Flow: Event ingestion with a disabled source
1. `src/app/api/events/route.ts` — `eventIngestionSchema.parse()` passes (`:9`).
2. `src/services/event-ingestion-service.ts` — `findActiveEventSourceByKey()` filters on `status: "ACTIVE"` and returns `null` (`src/repositories/event-source-repository.ts:22-27`).
3. `AppError(401, "INVALID_SOURCE_KEY", ...)` (`src/services/event-ingestion-service.ts:29-31`).
4. The route's catch maps it to `401` (`src/app/api/events/route.ts:22-24`).
Nothing is written. Note that no audit row is written for a rejected key either, so repeated bad-key attempts leave no trace.

## Flow: Enqueue a job for a date that already has an open job
1. `src/components/dashboard/jobs-panel.tsx` — "Enqueue job" sends `{ targetDate: "YYYY-MM-DD" }` (`:53`).
2. `src/app/api/jobs/aggregation/route.ts` — guard checks `manage_jobs`; `enqueueAggregationJobSchema.parse()` coerces the string to a `Date` (`:20`).
3. `src/services/aggregation-job-service.ts` — `startOfUtcDay()` (`:31`), then `listAggregationJobs()` loads **all** jobs (`:32`) and looks for the same day with status `QUEUED` or `RUNNING` (`:33-37`).
4. Found, so `AppError(409, "JOB_ALREADY_OPEN", ...)` (`:39-45`).
5. The hook's `fetchJson` throws with the message (`src/lib/http/client.ts:26-30`). `JobsPanel` does not render `enqueueMutation.error`, so the operator sees nothing happen (`src/components/dashboard/jobs-panel.tsx:50-57`).
If two enqueues for the same date arrive at the same moment, both can pass step 3 before either inserts, and both create a job, because the check (`:32-37`) is not inside the transaction that inserts (`:47`). See J3 in [request-lifecycle.md](../architecture/request-lifecycle.md#side-effects-of-how-the-claim-works).

## Flow: Process next job when aggregation fails
1-8. As in the happy path up to the claim. The job is now `RUNNING` and committed.
9. `src/repositories/analytics-event-repository.ts` — `summarizeEventsForUtcDay()` throws (for example, the database is unreachable) (`src/services/aggregation-job-service.ts:129`).
10. `catch` (`:175`): a new transaction writes `FAILED`, `completedAt`, `errorMessage`, and a `JOB_FAILED` audit row (`:176-202`).
11. `throw error` (`:204`). The guard maps it to `500` with the raw message (`src/lib/http/route-guards.ts:62-66`).
12. `useProcessNextJob` does not have an `onError`, so no invalidation happens and the job table still shows the old state until something refetches (`src/hooks/use-jobs.ts:42-59`).
If step 10 itself fails (database still down), the job stays `RUNNING` forever and blocks that date (J4).

## Flow: Two operators click "Process next queued job" at the same time
1. Both requests pass the guard and enter `processNextQueuedAggregationJob()`.
2. Both `findFirst` the same oldest `QUEUED` row (`src/repositories/aggregation-job-repository.ts:50-59`).
3. Both run `updateMany({ where: { id, status: "QUEUED" } })`. In PostgreSQL the second waits for the first's row lock, then re-checks the condition and matches 0 rows.
4. The first continues to aggregation; the second returns `null` (`src/services/aggregation-job-service.ts:95-97`) and the route answers `200 { processedJob: null }`.
Only the first caller writes a `JOB_STARTED` audit row, because the `count !== 1` return (`:95-97`) comes before the audit write (`:105`).

## Flow: `npm run jobs:process-once`
1. `scripts/process-queued-jobs.ts` — calls the service with `actorUserId: null` (`:5-7`). No session and no permission check.
2. The service writes `updatedById: nextJob.createdById` (`src/services/aggregation-job-service.ts:91`) and audit rows with `actorUserId: null`.
3. Prints either the processed job or `No queued aggregation jobs found.` (`scripts/process-queued-jobs.ts:9-16`). The second message is also printed when the script lost a race to another processor (J2).
4. On error, prints it and exits with code 1 (`:20-23`); `prisma.$disconnect()` runs in `finally` (`:24-26`).

## Flow: Logout
1. `src/components/dashboard/dashboard-shell.tsx` — `fetch("/api/auth/logout", { method: "POST" })` (`:34-36`).
2. `src/app/api/auth/logout/route.ts` — resolves the session (to get a user id for the audit row) and separately re-parses the cookie for the raw token (`:6-12`).
3. `src/services/auth-service.ts` — if a token exists, deletes the session row by hash and writes `LOGOUT` in one transaction (`:79-97`).
4. The route overwrites the cookie with an empty value that expired in 1970 (`src/app/api/auth/logout/route.ts:20-26`) and returns `200`.
5. The shell navigates to `/login` and refreshes (`src/components/dashboard/dashboard-shell.tsx:38-39`).
An expired-but-present cookie still triggers a delete and a `LOGOUT` row with `actorUserId: null`, because step 2's session lookup returns `null` for expired sessions.

## Practice: write your own trace
Pick `GET /api/metrics/trends?startDate=2026-10-01&endDate=2026-10-05` and write the trace in the format above. Check yourself against: `src/hooks/use-dashboard-metrics.ts:34-40`, `src/app/api/metrics/trends/route.ts:6-14`, `src/lib/validation/metric-schemas.ts:30-42`, `src/services/metric-query-service.ts:69-100`, `src/repositories/daily-metric-rollup-repository.ts:58-95`. Key detail to catch: trends rows come out in date order only because the repository sorts by `bucketDate` (`:94`) and the service keeps `Map` insertion order (`src/services/metric-query-service.ts:95`).
