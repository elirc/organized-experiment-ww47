# Admin Analytics Dashboard

Production-style Next.js application for event ingestion, daily aggregation jobs, and protected analytics views.

## Stack

- Next.js App Router + React + TypeScript
- PostgreSQL + Prisma
- Tailwind CSS
- Zod
- React Query
- REST APIs

## Why Prisma and REST

- Prisma fits this project better than Drizzle because the app has a broad relational surface area: sessions, users, raw events, rollups, jobs, metric views, and audit logs. The generated client keeps service and repository code readable for junior-to-mid engineers.
- REST fits better than tRPC here because the product naturally exposes multiple boundary types: browser clients, operator tooling, and machine ingestion. Explicit route files make request flow, RBAC, validation, and docs easier to trace.

## Quick Start

1. Create a `.env` file. **Correction:** there is no `.env.example` in the repo (`git ls-files` lists none); the only variable the code reads for the database is `DATABASE_URL` (`prisma/schema.prisma:7`).
2. Point `DATABASE_URL` at a PostgreSQL database.
3. Run `npm install`.
4. Run `npm run db:push`.
5. Run `npm run db:seed`.
6. Run `npm run dev`.

## Demo Credentials

- `admin@example.com`
- `analyst@example.com`
- `ingestor@example.com`
- `viewer@example.com`

Password for every seeded user: `password123`

## Project Docs

- [Architecture README](docs/architecture/README.md)
- [Domain model](docs/architecture/domain-model.md)
- [Auth and permissions](docs/architecture/auth-and-permissions.md)
- [Request lifecycle](docs/architecture/request-lifecycle.md)
- [Guided reading path](docs/learning/guided-reading-path.md)
- [Flow traces](docs/learning/flow-traces.md)
- [Load-bearing files](docs/learning/load-bearing-files.md)
- [Testing rationale](docs/learning/testing-rationale.md)
- [Concepts demonstrated](docs/learning/concepts-demonstrated.md)
- [Build journal](docs/learning/build-journal.md)
- [Architectural cartographer suite](docs/architectural-cartographer/README.md)
- [Mission learning path](docs/mission-learning-path/README.md)
- [User story build path](docs/user-story-build-path/README.md)

## Scripts

All scripts come from `package.json:5-17`.

| Script | What it runs | Notes |
| --- | --- | --- |
| `npm run dev` | `next dev` | Needs a reachable PostgreSQL at `DATABASE_URL`. |
| `npm run build` / `npm start` | `next build` / `next start` | Production build and server. |
| `npm run lint` | `eslint .` | Config in `eslint.config.mjs`. |
| `npm test` | `vitest` | Watch mode in an interactive terminal. Picks up all four `*.test.ts` files by Vitest's default include pattern. |
| `npm run test:run` | `vitest run --coverage` | One pass with V8 coverage (`@vitest/coverage-v8` is a dev dependency). |
| `npm run db:generate` | `prisma generate` | Also runs automatically as `postinstall`. |
| `npm run db:push` | `prisma db push` | No migrations folder exists; the schema is pushed directly. |
| `npm run db:seed` | `tsx prisma/seed.ts` | Deletes all rows in every table first (`prisma/seed.ts:71-78`), then seeds 4 users, 2 sources, 20 events, 2 saved views, rollups, and 1 succeeded job. |
| `npm run jobs:process-once` | `tsx scripts/process-queued-jobs.ts` | Processes at most one queued aggregation job, outside HTTP and without a session. |

The seed also prints the two demo ingestion keys: `src_web_demo_key` and `src_partner_demo_key` (created at `prisma/seed.ts:119` and `:125`, printed at `:288`).

## Roles at a glance

The role-to-permission map lives in `src/lib/auth/permissions.ts:13-25`.

| Role | Permissions | Can open `/dashboard`? |
| --- | --- | --- |
| `ADMIN` | all six | Yes |
| `ANALYST` | `view_metrics`, `view_raw_events`, `create_metric_views` | Yes |
| `INGESTOR` | `manage_jobs`, `ingest_events` | **No.** See the known issue below. |
| `VIEWER` | `view_metrics`, `create_metric_views` | Yes |

## Known issues found during the docs review

Each one is traced to specific lines by reading the code; nothing was executed for this review. Full evidence and fix sketches are in [Auth and permissions](docs/architecture/auth-and-permissions.md#findings) and [Request lifecycle](docs/architecture/request-lifecycle.md#aggregation-jobs-claiming-races-and-recovery).

1. Signing in as `ingestor@example.com` lands in a redirect loop. `/dashboard` requires `view_metrics` and redirects a session without it back to `/dashboard` (`src/app/dashboard/page.tsx:6`, `src/lib/auth/session.ts:84-86`).
2. The `/api/internal/jobs/process-next` route is "internal" by name only. Any `ADMIN` or `INGESTOR` session can call it (`src/app/api/internal/jobs/process-next/route.ts:5-7`).
3. Job claiming is safe against double-processing, but two concurrent enqueues for the same date both succeed, and a job stuck in `RUNNING` blocks that date forever (`src/services/aggregation-job-service.ts:31-47`).
4. A deactivated user's existing session keeps working until it expires, because session lookup never reads `User.isActive` (`src/lib/auth/session.ts:47-58`).
5. A malformed JSON body on a guarded route returns `500`, not `400` (`src/lib/http/route-guards.ts:51-66`).
6. Two admins demoting each other at the same moment can leave zero admins (`src/services/user-service.ts:31-51`).
7. `PATCH /api/users` returns the full updated `User` row, including `passwordHash`, to the browser. `updateUserRole()` has no `select` (`src/repositories/user-repository.ts:50-63`), the service returns it unchanged (`src/services/user-service.ts:51`, `:66`), and the route wraps it in `jsonSuccess` (`src/app/api/users/route.ts:21-27`).
