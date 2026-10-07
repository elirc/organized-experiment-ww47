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
   **Correction:** metadata is bounded by value type only (string, number, or boolean per key, `src/lib/validation/event-schemas.ts:21`). There is no limit on the number of keys or on string length, so one event can carry a very large JSON blob.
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
   **Correction (precision):** the guard is called with literal states on the success and failure paths (`assertAggregationJobTransition("RUNNING", "SUCCEEDED")` at `src/services/aggregation-job-service.ts:146`, `("RUNNING", "FAILED")` at `:177`), so those calls can never throw. The first call (`:81`) checks a row that was just selected with `status: "QUEUED"`, so it cannot throw either. The real protection against double-claiming is the `status: "QUEUED"` condition inside `updateMany` (`:84-87`).
5. `src/repositories/aggregation-job-repository.ts` — `findNextQueuedAggregationJob()` and `updateAggregationJob()` manage queue state.
   **Correction:** the `RUNNING` write does not go through `updateAggregationJob()`. The service calls `tx.aggregationJobRun.updateMany({ where: { id, status: "QUEUED" } })` directly (`src/services/aggregation-job-service.ts:83-93`). `updateAggregationJob()` is used only for the terminal `SUCCEEDED` and `FAILED` writes (`:148-157`, `:179-188`), and it updates by `id` alone.
6. `src/repositories/analytics-event-repository.ts` — `summarizeEventsForUtcDay()` reads raw events into grouped daily summaries.
   Note: this read runs **before** and **outside** the write transaction (`src/services/aggregation-job-service.ts:129` versus `:131`).
7. `src/repositories/daily-metric-rollup-repository.ts` — `replaceDailyRollupsForDate()` replaces the target bucket atomically inside the transaction.
8. Returns `200` with `{ ok: true, data: { processedJob } }`.

Request: Viewer tries to read admin users and gets rejected
1. `src/app/api/users/route.ts` — `GET` is wrapped with `withRouteGuard({ permission: "manage_users" })`.
2. `src/lib/http/route-guards.ts` — `getRequestSession()` resolves the session and `hasPermission()` checks the viewer role.
3. `src/lib/auth/permissions.ts` — `rolePermissions` does not grant `manage_users` to `VIEWER`.
4. Request is rejected before `src/services/user-service.ts` or `src/repositories/user-repository.ts` are called.
5. Returns `403` with `{ ok: false, error: { code: "FORBIDDEN", message } }`.

Request: Client sends a malformed JSON body to a guarded route
1. `src/app/api/jobs/aggregation/route.ts` — `POST` runs inside the guard and calls `request.json()` (`:20`).
2. `request.json()` throws a `SyntaxError` before `enqueueAggregationJobSchema.parse()` runs.
3. `src/lib/http/route-guards.ts` — the error is neither `ZodError` nor `AppError`, so it falls to the last branch (`:62-66`).
4. Returns `500` with `{ ok: false, error: { code: "INTERNAL_SERVER_ERROR", message: <the JSON parser's error message> } }`, because line 65 echoes `error.message`.

Request: `INGESTOR` signs in through the browser
1. `src/components/forms/login-form.tsx` — on success, `router.push("/dashboard")` (`:43`).
2. `src/app/dashboard/layout.tsx` — `requirePageSession()` with no permission passes (`:9`).
3. `src/app/dashboard/page.tsx` — `requirePageSession("view_metrics")` (`:6`). `INGESTOR` lacks it (`src/lib/auth/permissions.ts:23`).
4. `src/lib/auth/session.ts` — `redirect("/dashboard")` (`:84-86`), which is the page in step 3.
5. The browser loops until it gives up. The only page this role can use is `/dashboard/jobs`, and it has to be typed by hand.

## Status codes by route

| Route | Success | Expected failures |
| --- | --- | --- |
| `POST /api/auth/login` | `200` + cookie | `400 INVALID_INPUT`, `401 INVALID_CREDENTIALS`, `500` (bad JSON or DB down) |
| `POST /api/auth/logout` | `200 { signedOut: true }` | none; it does not require a valid session |
| `POST /api/events` | `201` | `400 INVALID_INPUT`, `401 INVALID_SOURCE_KEY`, `500` |
| guarded `GET` routes | `200` | `401`, `403`, `400` (bad filter query on metrics routes), `500` |
| `POST /api/metric-views` | `201` | `401`, `403`, `400`, `500` |
| `POST /api/jobs/aggregation` | `201` | `401`, `403`, `400`, `409 JOB_ALREADY_OPEN`, `500` |
| `POST /api/internal/jobs/process-next` | `200 { processedJob }` (may be `null`) | `401`, `403`, `500` when aggregation fails (the job is marked `FAILED` first) |
| `PATCH /api/users` | `200` | `401`, `403`, `400`, `404 USER_NOT_FOUND`, `409 LAST_ADMIN_PROTECTION`, `500` |

Metrics filters: `startDate` and `endDate` are required. `searchParams.get()` returns `null` when they are missing, and `z.coerce.date()` turns `null` into `1970-01-01` rather than failing, so a request with no dates quietly returns an empty result instead of `400`, and a request missing only `startDate` scans every rollup from 1970 to `endDate` (by reading `src/lib/validation/metric-schemas.ts:14-15`, `:36-37`; `new Date(null)` is the epoch in JavaScript). The UI always sends both dates (`src/lib/utils/metric-filter.ts:13-14`).

## Aggregation jobs: claiming, races, and recovery

This section answers two questions: can two processors run the same job, and what happens when things go wrong.

### The claim, step by step

`processNextQueuedAggregationJob()` (`src/services/aggregation-job-service.ts:71-206`):

1. Open transaction 1 (`:74`).
2. `findFirst` the oldest `QUEUED` job (`src/repositories/aggregation-job-repository.ts:50-59`). This is a plain `SELECT`. It takes no row lock and does not use `FOR UPDATE SKIP LOCKED`.
3. `updateMany` with `WHERE id = ? AND status = 'QUEUED'`, setting `RUNNING`, `startedAt`, and `updatedById` (`:83-93`).
4. If `count !== 1`, return `null` (`:95-97`).
5. Re-read the row and write `JOB_STARTED` to the audit log, then commit (`:99-118`).
6. Outside any transaction, run the summary SQL for `[targetDate, targetDate + 1 day)` (`:125-129`).
7. Transaction 2: delete that day's rollups, insert the new ones, set `SUCCEEDED`, audit `JOB_COMPLETED` (`:131-172`).
8. On any error in 6 or 7: transaction 3 sets `FAILED` with the message and audits `JOB_FAILED`, then rethrows (`:175-205`).

### Can two processors double-process one job? No.

Two callers (two browser clicks, or the script plus a click) can both select the same row in step 2. In PostgreSQL at the default READ COMMITTED level, the second `UPDATE` in step 3 waits for the first transaction's row lock. When the first commits, PostgreSQL re-checks the `WHERE` against the new row, sees `status = 'RUNNING'`, and updates 0 rows. The second caller returns `null` at step 4 (by reading, PostgreSQL semantics).

The code does not depend on the first `SELECT` being exclusive. Even if both callers pick the same row, only one `updateMany` can change `status` from `QUEUED`, and the other sees `count === 0` and leaves before writing the `JOB_STARTED` audit row (`:95-97` comes before `:105`).

### Side effects of how the claim works

| # | Behavior | Evidence | Checked |
| --- | --- | --- | --- |
| J1 | The losing processor returns `null` even if other jobs are still queued. It does not retry the next row. With three queued jobs and two concurrent processors that both pick the oldest, one job runs and two stay `QUEUED`. | `:95-97` | by reading |
| J2 | Because of J1, the script prints `No queued aggregation jobs found.` when it lost a race, which is false. | `scripts/process-queued-jobs.ts:9-11` | by reading |
| J3 | Two concurrent **enqueues** for the same date both succeed. The duplicate check loads all jobs and filters in JavaScript, outside any transaction, and no unique index backs it. | `src/services/aggregation-job-service.ts:32-47`; `prisma/schema.prisma:117-134` | by reading |
| J4 | A job left in `RUNNING` (process killed after step 5, or transaction 3 itself failing) stays there forever. Nothing reads `startedAt` to detect stale runs, and `RUNNING -> QUEUED` is not an allowed transition. | `src/services/aggregation-job-state.ts:15` | by reading (the processor only selects `QUEUED`; enqueue treats `RUNNING` as open) |
| J5 | Because of J4, that date can never be re-aggregated through the app. The duplicate check treats `RUNNING` as open. A manual SQL update is the only way out. | `src/services/aggregation-job-service.ts:33-37` | by reading |
| J6 | If the duplicate jobs from J3 run **concurrently**, both transactions delete and insert rollups for the same `bucketDate`. The second insert hits the compound unique index and fails with a unique-constraint error once the first commits. That job is marked `FAILED`. The data stays correct (the first job's rows). | `prisma/schema.prisma:113`; `src/repositories/daily-metric-rollup-repository.ts:43-55` | by reading |
| J7 | If the duplicate jobs run **one after another**, the second simply replaces the first's rows with the same numbers. Wasted work, correct data. | same | by reading |
| J8 | Events for the target day that arrive after step 6 are not in the rollup. Events that arrive after `SUCCEEDED` with an old `occurredAt` are never counted unless someone enqueues that date again, which is allowed because `SUCCEEDED` is not "open". | `:33-37`, `:129` | by reading |
| J9 | An error in the final re-read (`:174`) does **not** turn a `SUCCEEDED` job into `FAILED`. The line is `return findAggregationJobById(...)` without `await`, so its rejection skips the `catch`. The caller still gets an error (`500` over HTTP) even though the job succeeded. | `:174` | by reading: a `return` of a promise inside `try` without `await` lets the rejection escape the `catch` |
| J10 | The terminal writes use `updateAggregationJob()`, which updates by `id` only. Safe today because only the claimer reaches them. If someone later adds a "requeue stuck job" action, a slow first worker could overwrite the second worker's result. | `src/repositories/aggregation-job-repository.ts:61-78` | by reading |
| J11 | `GET /api/jobs/aggregation` and the duplicate check both load every job row ever written, with no limit. | `src/repositories/aggregation-job-repository.ts:34-47` | by reading |

### Fix sketches

- J1/J2: claim in one statement, for example `UPDATE ... SET status='RUNNING' WHERE id = (SELECT id FROM "AggregationJobRun" WHERE status='QUEUED' ORDER BY "queuedAt" LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *` through `$queryRaw`. Losers then move on to the next row instead of returning `null`.
- J3: a partial unique index on `targetDate` where status is `QUEUED` or `RUNNING` (needs a SQL migration), then map the unique-violation error to `409`.
- J4/J5: a reaper that moves `RUNNING` rows older than a timeout to `FAILED`, and allow re-enqueue after `FAILED` (already allowed).
- J10: add `status: "RUNNING"` to the `where` of the terminal updates and check the count.

### Debugging scenarios for jobs

| Symptom | Cause | Where to look |
| --- | --- | --- |
| "Process next" returns `processedJob: null` but the table shows `QUEUED` rows | Another processor won the race (J1) | `src/services/aggregation-job-service.ts:95-97` |
| Enqueue returns `409` but no job for that date is moving | A stuck `RUNNING` row (J4) | `SELECT * FROM "AggregationJobRun" WHERE status='RUNNING'` |
| Two `QUEUED` rows for the same date | Concurrent enqueue (J3) | `src/services/aggregation-job-service.ts:32-47` |
| A job `FAILED` with a unique-constraint message | Duplicate jobs ran in parallel (J6) | `prisma/schema.prisma:113` |
| Dashboard total is lower than raw events for a day | Late events after the run (J8) | Re-enqueue that date |
| The job list shows `SUCCEEDED` but the click showed an error | J9 | Server log for the re-read failure |
