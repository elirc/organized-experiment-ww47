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

1. Copy `.env.example` to `.env`.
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
