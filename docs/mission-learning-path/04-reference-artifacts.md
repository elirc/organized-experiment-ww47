### Mission 25: Write the Docs That Don't Exist
**Tier:** Senior
**Time Estimate:** 90 minutes
**Goal:** Convert codebase knowledge into action references for future work.
**The Concept:** Good internal docs are runbooks for attention. They help the next engineer make the right first move [README.md:19-26].
**Design Intent Before You Read the Code:** Write references that help someone act: orient, review, debug, change, monitor, explain.
**Find It In The Code:** Use the references below as the deliverable.

```text
Reference source anchors:
- Setup: README.md:19-26
- Domain: prisma/schema.prisma:47-161
- Auth: src/lib/auth/session.ts:21-110
- Routes: src/app/api/users/route.ts:9-29
- Jobs: src/services/aggregation-job-service.ts:27-208
```

**The Aha Moment:** Documentation is part of the system's operational surface.
**Socratic Checkpoint:** What would a day-one engineer need? What would a reviewer need? What would an incident responder need? What would a feature builder need? What would an interview answer need?
**How to self-grade:** Strong answers cite actual files and produce checklists that reduce future risk.
**Connects To:** This mission feeds real maintenance work because it turns study into reusable habits.

## Doc 1: Junior Onboarding Checklist

- Run setup from README: `.env`, `DATABASE_URL`, `npm install`, `db:push`, `db:seed`, `dev` [README.md:19-26] [.env.example:1].
- Log in as seeded users and compare navigation by role [README.md:28-35] [src/lib/auth/permissions.ts:37-60].
- Read schema models before UI files [prisma/schema.prisma:47-161].
- Trace one page from `src/app/dashboard/*/page.tsx` to its component [src/app/dashboard/events/page.tsx:4-23].
- Make first PR in a low-risk UI file such as `RecentEventsPanel` [src/components/dashboard/recent-events-panel.tsx:15-55].

## Doc 2: Architecture Guide for New Engineers

Navigate from outside in: page -> component -> hook -> route -> service -> repository -> schema. Example: dashboard metrics follow `DashboardOverview` [src/components/dashboard/dashboard-overview.tsx:15-103], metric hooks [src/hooks/use-dashboard-metrics.ts:24-40], metric routes [src/app/api/metrics/overview/route.ts:6-14], metric service [src/services/metric-query-service.ts:23-100], rollup repository [src/repositories/daily-metric-rollup-repository.ts:58-95], and `DailyMetricRollup` model [prisma/schema.prisma:101-115].

## Doc 3: Code Review Checklist

- Check route guard and permission [src/lib/http/route-guards.ts:35-45].
- Check Zod validation [src/lib/validation/user-schemas.ts:13-16].
- Check service invariants [src/services/user-service.ts:38-49].
- Check transaction boundaries [src/services/auth-service.ts:44-65].
- Check query filters and selects [src/repositories/analytics-event-repository.ts:49-69].
- Check React Query invalidation [src/hooks/use-jobs.ts:54-58].
- Check tests for the riskiest behavior [src/repositories/metric-view-repository.test.ts:24-43].

## Doc 4: Debugging Playbook

- Auth failure: inspect login route, auth service, password verification, session creation, and cookie flags [src/app/api/auth/login/route.ts:9-25] [src/services/auth-service.ts:23-77] [src/lib/auth/password.ts:21-37].
- Permission failure: inspect `rolePermissions`, page guard, and route guard [src/lib/auth/permissions.ts:13-60] [src/lib/auth/session.ts:77-89] [src/lib/http/route-guards.ts:35-45].
- Missing metrics: inspect query hook, route parser, service reducer, rollup repository, and latest job status [src/hooks/use-dashboard-metrics.ts:24-40] [src/services/metric-query-service.ts:23-100] [src/services/aggregation-job-service.ts:146-174].
- Bad event ingestion: inspect event schema, source lookup, and event write [src/lib/validation/event-schemas.ts:13-22] [src/services/event-ingestion-service.ts:27-68].

## Doc 5: Change Playbook

1. Branch from a clean working tree if Git is available; this inspected directory was not a Git repository.
2. Identify the domain model in Prisma [prisma/schema.prisma:47-161].
3. Add repository functions first for database access [src/repositories/user-repository.ts:18-71].
4. Add service logic and invariants [src/services/user-service.ts:22-67].
5. Add route validation and guard [src/app/api/users/route.ts:9-29].
6. Add hook and invalidation [src/hooks/use-users.ts:15-35].
7. Add UI states [src/components/dashboard/user-admin-panel.tsx:16-59].
8. Add tests around the highest-risk behavior [src/app/api/users/route.test.ts:19-28].

## Doc 6: Senior Ownership Notes

Monitor source-key ingestion failures [src/services/event-ingestion-service.ts:27-31], job failures [src/services/aggregation-job-service.ts:175-205], stale rollups [src/repositories/daily-metric-rollup-repository.ts:27-56], admin role changes [src/services/user-service.ts:53-64], and auth failures [src/services/auth-service.ts:29-39]. Improve password hashing before production [src/lib/auth/password.ts:13-39]. Leave the route-service-repository separation intact unless a change clearly reduces complexity [src/app/api/users/route.ts:9-29] [src/services/user-service.ts:22-67] [src/repositories/user-repository.ts:18-71].

## Doc 7: Interview Walkthrough

Practice answer: "I worked with a Next.js analytics operations dashboard. It uses App Router pages for protected dashboard routes, React Query hooks for server state, REST route handlers with centralized guards, Prisma-backed repositories, and PostgreSQL models for users, sessions, raw events, rollups, jobs, saved metric views, and audit logs. The most interesting workflow is daily aggregation: an operator queues a job, the backend atomically claims it, summarizes raw events with SQL, replaces rollup rows idempotently, audits the result, and invalidates dashboard queries." Evidence: stack [README.md:7-17], session guard [src/app/dashboard/layout.tsx:4-12], hooks [src/hooks/use-jobs.ts:20-59], route guard [src/lib/http/route-guards.ts:27-69], job service [src/services/aggregation-job-service.ts:71-206], schema [prisma/schema.prisma:47-161].

