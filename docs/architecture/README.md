# Architecture Overview

This project is a single-organization admin analytics product with two separate trust boundaries: browser-authenticated dashboard traffic and source-key-authenticated event ingestion. The dashboard reads from precomputed rollups in `src/repositories/daily-metric-rollup-repository.ts`, while raw writes land through `src/repositories/analytics-event-repository.ts`. Aggregation jobs bridge those two stores in `src/services/aggregation-job-service.ts`.

## Top-level folders

- `src/app`
  Route handlers and pages. Examples: `src/app/api/events/route.ts` accepts ingestion traffic, and `src/app/dashboard/jobs/page.tsx` gates the operator UI before rendering `src/components/dashboard/jobs-panel.tsx`.
- `src/components`
  Client-facing UI panels and forms. Examples: `src/components/forms/login-form.tsx` owns login state, and `src/components/dashboard/dashboard-overview.tsx` renders React Query-backed metrics.
- `src/hooks`
  React Query transport hooks. Examples: `src/hooks/use-dashboard-metrics.ts` calls `/api/metrics/*`, and `src/hooks/use-jobs.ts` coordinates queue and process mutations.
- `src/lib`
  Shared infrastructure and request boundaries. Examples: `src/lib/http/route-guards.ts` centralizes auth failures, `src/lib/auth/session.ts` resolves session cookies, and `src/lib/validation/event-schemas.ts` defines the ingestion Zod boundary.
- `src/services`
  Business logic. Examples: `src/services/event-ingestion-service.ts` turns validated payloads into raw events, `src/services/metric-view-service.ts` derives ownership from the authenticated session, and `src/services/aggregation-job-service.ts` owns the job lifecycle.
- `src/repositories`
  Database access. Examples: `src/repositories/metric-view-repository.ts` scopes private saved views, and `src/repositories/aggregation-job-repository.ts` persists queue state.
- `prisma`
  Database schema and seed logic. `prisma/schema.prisma` defines the data model; `prisma/seed.ts` populates demo users, sources, raw events, metric views, rollups, and one completed job run.
- `scripts`
  Operational entry points outside HTTP. `scripts/process-queued-jobs.ts` is the background-worker style path that calls `processNextQueuedAggregationJob()`.

## Layer relationship

The core request path is consistent:

1. A route file in `src/app/api/**/route.ts` receives HTTP.
2. `src/lib/http/route-guards.ts` authenticates and enforces permission checks when the route is dashboard-facing.
3. A schema file in `src/lib/validation/*.ts` parses external input.
4. A service in `src/services/*.ts` applies product rules.
5. A repository in `src/repositories/*.ts` issues Prisma queries.

That separation is what makes the docs in `docs/architecture/request-lifecycle.md` and `docs/learning/flow-traces.md` traceable instead of aspirational.

Exceptions to the five steps: `POST /api/auth/login`, `POST /api/auth/logout` and `POST /api/events` skip step 2 and write their own `try/catch` (`src/app/api/auth/login/route.ts:9-49`, `src/app/api/auth/logout/route.ts:5-29`, `src/app/api/events/route.ts:7-32`). `POST /api/internal/jobs/process-next` skips step 3 because it reads no input (`src/app/api/internal/jobs/process-next/route.ts:5-16`). The metrics routes parse query strings, not bodies (`src/app/api/metrics/overview/route.ts:9-10`).

## Size of the codebase

The whole app is small enough to read in a day: 13 route handlers in 10 route files under `src/app/api`, 8 service files, 8 repository files, 5 validation files, 4 dashboard pages under one dashboard layout plus the login and root pages, and 4 test files. There is no `middleware.ts` or `proxy.ts`, no migrations folder (the schema is applied with `prisma db push`, `package.json:13`), and no `.env.example`.

## Where to go next in this folder

| Question | Document |
| --- | --- |
| Who can call what, and what exactly happens inside the guard? | [auth-and-permissions.md](auth-and-permissions.md), sections "Route-by-route gate table" and "Inside the auth wrapper" |
| Is the internal job route actually internal? | [auth-and-permissions.md](auth-and-permissions.md#how-the-internal-job-route-is-protected) |
| Can two workers process the same job? | [request-lifecycle.md](request-lifecycle.md#aggregation-jobs-claiming-races-and-recovery) |
| Which constraints exist and which rules are only in code? | [domain-model.md](domain-model.md) |

## Findings index

| ID | Finding | Severity | Checked | Details |
| --- | --- | --- | --- | --- |
| A1 | `INGESTOR` redirect loop on `/dashboard` | High (role unusable) | reading | [auth](auth-and-permissions.md#findings) |
| A2 | Deactivated users keep working sessions | High | reading | [auth](auth-and-permissions.md#findings) |
| A3 | Malformed JSON gives `500` and echoes the parser message | Low | reading | [auth](auth-and-permissions.md#findings) |
| A4 | "Internal" job route open to any `manage_jobs` session | Medium | reading | [auth](auth-and-permissions.md#how-the-internal-job-route-is-protected) |
| A5 | Last-admin check can be raced | Medium | reading (PostgreSQL READ COMMITTED semantics) | [auth](auth-and-permissions.md#findings) |
| A6 | Dead permission and helpers (`ingest_events`, `assertPermission`, `destroySessionFromRequest`, app `hashPassword`) | Low | reading | [auth](auth-and-permissions.md#permissions-defined-but-never-enforced) |
| J1-J2 | Losing processor returns `null` while work remains | Low | reading | [lifecycle](request-lifecycle.md#side-effects-of-how-the-claim-works) |
| J3 | Concurrent enqueue creates duplicate open jobs | Medium | reading | [lifecycle](request-lifecycle.md#side-effects-of-how-the-claim-works) |
| J4-J5 | Stuck `RUNNING` job blocks its date forever | Medium | reading | [lifecycle](request-lifecycle.md#side-effects-of-how-the-claim-works) |
| D1 | Seeded saved views have a different `filters` shape and render "undefined to undefined" | Low | reading | [domain model](domain-model.md#invariants-the-schema-does-not-enforce) |
| A9 | `PATCH /api/users` returns `passwordHash` in the JSON response | High | reading | [auth](auth-and-permissions.md#findings) |

The job claim itself is **not** a finding: the conditional `updateMany` prevents double-processing (by reading the `WHERE` clause at `src/services/aggregation-job-service.ts:84-87` and PostgreSQL's re-check of `UPDATE` conditions under READ COMMITTED).

## Does `npm test` run the tests?

`npm test` runs `vitest` (`package.json:10`). Vitest's default include pattern matches `**/*.test.ts`, and `vitest.config.ts:4-16` does not override it, so all four test files are collected:

| File | Imports Prisma client? | Needs a database? |
| --- | --- | --- |
| `src/app/api/users/route.test.ts` | Yes, through `user-service` -> `@/lib/prisma/client`. The client is constructed but no query runs, because the guard returns `403` first. | No, but it needs `prisma generate` output |
| `src/repositories/metric-view-repository.test.ts` | Mocked (`:10-16`) | No |
| `src/services/aggregation-job-state.test.ts` | No | No |
| `src/lib/validation/event-schemas.test.ts` | No (needs `zod`) | No |

In an interactive terminal `vitest` stays in watch mode; `npm run test:run` runs once with coverage. These tests were **not** run during this review; `node_modules` is not installed in this checkout.

## How the claims in this folder were checked

Nothing was installed, built, or executed for this review. Every claim in these documents comes from reading the cited lines. Where a document predicts runtime behavior, for example a race between two requests, the prediction follows from the order of reads and writes in the cited code and, where noted, from PostgreSQL's documented READ COMMITTED behavior. Treat those predictions as hypotheses to confirm.

If you want to confirm them yourself, these are the cheapest experiments, in order of value:

| Claim | Smallest experiment | What you should see if the docs are right |
| --- | --- | --- |
| A1 redirect loop | Sign in as `ingestor@example.com` / `password123` | The browser reports too many redirects |
| A2 inactive session | Sign in as any user, then set `"isActive" = false` on that row in SQL and reload | The dashboard still loads |
| A3 bad JSON | `curl -X POST` to `/api/jobs/aggregation` with an admin cookie and body `{bad` | `500 INTERNAL_SERVER_ERROR` with a JSON parser message |
| A9 hash leak | Change any user's role in the admin panel and inspect the `PATCH` response in DevTools | A `passwordHash` field in `data` |
| J3 duplicate enqueue | Fire two `POST /api/jobs/aggregation` requests for the same date with `Promise.all` | Sometimes two `QUEUED` rows, depending on timing |
| Transition table | Call `assertAggregationJobTransition` for all 16 pairs in a scratch Vitest file | Four pairs pass, twelve throw `AppError` with status 409 |
