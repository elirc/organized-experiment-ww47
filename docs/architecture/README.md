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
