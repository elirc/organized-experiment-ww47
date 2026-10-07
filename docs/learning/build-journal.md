# Build Journal

## Stage 1 — Frame the product
- Built: The initial architecture choices for a dashboard that ingests raw events, runs daily aggregation jobs, and serves protected metric views.
- Decision: Store both raw events and rollups.
  Why it matters: Reporting speed and replayability pull in opposite directions.
  Options: raw events only (simpler writes, expensive reads), rollups only (fast reads, no replay/audit trail), both raw and rollups (more moving parts, best operational flexibility).
  Choice: both raw events and rollups, implemented in `prisma/schema.prisma`, `src/repositories/analytics-event-repository.ts`, and `src/repositories/daily-metric-rollup-repository.ts`.
  Why this won: it keeps dashboards fast without sacrificing the ability to replay or audit ingestion.
  Junior/mid/senior lens: a junior often optimizes for the first chart query, a mid-level engineer notices the backfill story, and a senior worries about operational recovery and data trust.

## Stage 2 — Choose the core stack
- Built: Next.js App Router, TypeScript, PostgreSQL, Prisma, Tailwind, Zod, React Query, and REST.
- Decision: Prisma vs Drizzle and REST vs tRPC.
  Options: Prisma (readable relational client) vs Drizzle (tighter SQL control, more query detail in app code); REST (explicit boundary, polyglot-friendly) vs tRPC (strong end-to-end typing, tighter frontend coupling).
  Choice: Prisma and REST, visible in repository files under `src/repositories/*.ts` and route files under `src/app/api/**/route.ts`.
  Why this won: the product has several distinct request types, and explicit routes plus readable relational queries are better for learning and maintainability here.
  Junior/mid/senior lens: a junior may overvalue end-to-end type magic, a mid-level engineer notices code review readability, and a senior notices integration boundaries and long-term portability.

## Stage 3 — Define auth and permissions
- Built: Session cookies, hashed session lookup, role-to-permission mapping, and source-key-based ingestion auth.
- Decision: Single auth mode vs dual auth mode.
  Options: browser sessions for everything (awkward for machine ingestion), source keys for everything (bad for dashboard UX and admin auditing), or sessions for humans plus source keys for ingestion.
  Choice: dual auth, implemented in `src/lib/auth/session.ts` and `src/services/event-ingestion-service.ts`.
  Why this won: it matches the actual actors in the system instead of forcing one credential type into two very different workflows.
  Junior/mid/senior lens: a junior may chase one universal auth abstraction, a mid-level engineer notices actor differences, and a senior optimizes for correct trust boundaries and auditability.

## Stage 4 — Build async reporting workflow
- Built: Queueable aggregation jobs with explicit status transitions and audit logging.
- Decision: Synchronous admin action vs queued job record.
  Options: compute rollups inline in the request (simple demo, weak operations story), fire-and-forget background work with no durable row (hard to inspect), or durable job rows plus a processor.
  Choice: durable job rows plus a processor via `src/services/aggregation-job-service.ts` and `scripts/process-queued-jobs.ts`.
  Why this won: it makes workflow state, retries, and operator visibility explicit in code.
  **Correction:** there is no retry mechanism in code. `FAILED` and `SUCCEEDED` are terminal (`src/services/aggregation-job-state.ts:16-17`). The only "retry" is enqueuing a new job for the same date, which the duplicate check allows because it only blocks `QUEUED` and `RUNNING` (`src/services/aggregation-job-service.ts:33-37`). A job stuck in `RUNNING` cannot be retried at all.
  **Correction (precision):** the HTTP "processor" runs the whole aggregation inside the request (`src/app/api/internal/jobs/process-next/route.ts:8-10`), so in practice this is "durable job rows plus a synchronous, manually triggered processor". The script is the same code without auth (`scripts/process-queued-jobs.ts:5-7`); nothing schedules it.
  Junior/mid/senior lens: a junior often values speed of implementation, a mid-level engineer notices failure recovery, and a senior insists that operations need durable state.

## Stage 5 — Keep single-tenancy explicit
- Built: Single-organization app with explicit user-level isolation for saved metric views.
- Decision: Add multi-tenancy now or design for later.
  Options: full multi-tenancy now (more realism, more surface area), no isolation at all (simpler, unsafe for user-owned data), or single tenant with owner-aware scoping and documented tenant seams.
  Choice: single tenant plus owner scoping in `src/repositories/metric-view-repository.ts` and future-tenant notes in `docs/architecture/auth-and-permissions.md`.
  Why this won: the product prompt did not require multi-org boundaries, but ignoring future scoping entirely would teach the wrong habits.
  Junior/mid/senior lens: a junior may either overbuild tenancy or skip scoping completely, a mid-level engineer balances scope, and a senior prepares clean seams for future expansion.

## PR Slices

### Slice 1 — Data model, auth primitives, and database boundaries
- Purpose in one sentence: Establish the schema, session model, and foundational repositories so later features have a stable base.
- Files with novel logic: `prisma/schema.prisma`, `prisma/seed.ts`, `src/lib/auth/session.ts`, `src/lib/auth/password.ts`, `src/repositories/session-repository.ts`, `src/repositories/user-repository.ts`
- Reviewer focus:
  `prisma/schema.prisma` — verify enum choices, unique constraints, and rollup uniqueness around each model definition.
  `src/lib/auth/session.ts` — verify token hashing and expiry enforcement inside `getSessionFromToken()` and `getRequestSession()`.
  `src/repositories/user-repository.ts` — verify active-user filtering in `findActiveUserByEmail()` and last-admin support in `countActiveAdmins()`.
- Strong-reviewer catch: approving sessions that store raw tokens or forgetting to index lookup paths.

### Slice 2 — Request boundary, RBAC, and auth routes
- Purpose in one sentence: Make request validation and role enforcement explicit before any business feature ships.
- Files with novel logic: `src/lib/http/route-guards.ts`, `src/lib/auth/permissions.ts`, `src/lib/validation/*.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`, `src/app/api/users/route.ts`
- Reviewer focus:
  `src/lib/http/route-guards.ts` — verify the order of session resolution, permission checks, and error handling.
  `src/lib/auth/permissions.ts` — verify the role matrix against the intended product behavior.
  `src/app/api/users/route.ts` — verify the route stays thin and delegates to validation/service layers.
- Strong-reviewer catch: approving UI-only permission gating without proving the backend rejects the same action.

### Slice 3 — Event ingestion and raw-event inspection
- Purpose in one sentence: Create the machine-facing ingestion path and a bounded operator view into recent raw events.
- Files with novel logic: `src/app/api/events/route.ts`, `src/services/event-ingestion-service.ts`, `src/repositories/event-source-repository.ts`, `src/repositories/analytics-event-repository.ts`, `src/app/api/events/recent/route.ts`, `src/services/event-query-service.ts`
- Reviewer focus:
  `src/services/event-ingestion-service.ts` — verify source-key lookup occurs before `createAnalyticsEvent()`.
  `src/repositories/analytics-event-repository.ts` — verify write shape and summary-query field selection.
  `src/app/api/events/recent/route.ts` — verify the raw-event screen stays behind `view_raw_events`.
- Strong-reviewer catch: approving unbounded event metadata or an unprotected raw-event endpoint because "it is internal."

### Slice 4 — Aggregation jobs and metric reporting
- Purpose in one sentence: Turn raw events into durable daily rollups and expose fast dashboard metrics.
- Files with novel logic: `src/services/aggregation-job-state.ts`, `src/services/aggregation-job-service.ts`, `src/repositories/aggregation-job-repository.ts`, `src/repositories/daily-metric-rollup-repository.ts`, `src/services/metric-query-service.ts`, `src/app/api/metrics/*/route.ts`
- Reviewer focus:
  `src/services/aggregation-job-service.ts` — verify atomic claim logic and the separation between queue state and heavy aggregation work.
  `src/repositories/daily-metric-rollup-repository.ts` — verify replacement semantics instead of additive writes.
  `src/services/metric-query-service.ts` — verify naming around `bucketedUniqueActors` so the UI does not over-promise precision.
- Strong-reviewer catch: approving a second write to the same terminal job state or overlooking rollup rerun idempotency.

### Slice 5 — Saved metric views, dashboard UI, and tests
- Purpose in one sentence: Add owner-scoped saved views, a usable dashboard surface, and targeted regression tests.
- Files with novel logic: `src/services/metric-view-service.ts`, `src/repositories/metric-view-repository.ts`, `src/components/dashboard/*.tsx`, `src/hooks/*.ts`, `src/app/dashboard/*`, `src/app/api/users/route.test.ts`, `src/repositories/metric-view-repository.test.ts`
- Reviewer focus:
  `src/repositories/metric-view-repository.ts` — verify the non-admin `where` clause.
  `src/components/dashboard/dashboard-shell.tsx` — verify the UI mirrors the backend permission model without replacing it.
  `src/app/api/users/route.test.ts` — verify the permission rejection test actually fails if the guard is removed.
- Strong-reviewer catch: approving saved-view creation that trusts a client-sent owner id.
