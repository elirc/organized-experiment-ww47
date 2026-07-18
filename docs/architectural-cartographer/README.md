# Architectural Cartographer

This suite is a top-down map of the Admin Analytics Dashboard, a Next.js App Router application for event ingestion, daily aggregation jobs, protected metric views, and role-aware dashboard operations [README.md:1-17].

Use it in this order:

1. `00-reading-map.md` for the first mental model and the top files to read.
2. `01-junior-engineer.md` for setup, folder orientation, entry points, components, routes, and vocabulary.
3. `02-mid-level-engineer.md` for contracts, state, API paths, and a full-stack trace.
4. `03-senior-engineer.md` for critique, risk, tests, performance, security, and ownership.
5. `04-reference-suite.md` when you are doing real work and need a permanent architecture reference.

Each checkpoint includes questions and an immediate self-grading rubric. Do not treat the questions like a quiz you pass once. Treat them like operator checks on a reporting pipeline: the goal is to catch weak mental models before they become production mistakes.

The line references are part of the learning method. When this guide says the dashboard uses React Query, open the provider that creates the query client [src/components/providers/query-provider.tsx:10-33], then open a hook that consumes it [src/hooks/use-dashboard-metrics.ts:24-40]. When it says the backend uses guarded REST routes, open the guard [src/lib/http/route-guards.ts:27-69], then open a route using it [src/app/api/jobs/aggregation/route.ts:9-30].

