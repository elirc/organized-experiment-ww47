# Senior Engineer Guide

## Architectural Critique

Scores use 1 as weak and 5 as strong.

- Scalability: 3/5. The app wisely reads dashboard metrics from rollups instead of raw events [src/app/dashboard/page.tsx:15-18] [src/services/metric-query-service.ts:23-100], but job processing is a synchronous route/script path rather than a real worker queue [src/app/api/internal/jobs/process-next/route.ts:5-16] [scripts/process-queued-jobs.ts:4-26].
- TypeScript discipline: 4/5. Roles, permissions, API envelopes, filters, and sessions are typed [src/types/auth.ts:1-23] [src/lib/http/client.ts:1-33] [src/lib/utils/metric-filter.ts:3-41], but frontend response types are duplicated manually instead of inferred from route/service contracts [src/hooks/use-dashboard-metrics.ts:11-22].
- Separation of concerns: 4/5. Routes adapt HTTP [src/app/api/jobs/aggregation/route.ts:17-30], services own business rules [src/services/user-service.ts:31-67], repositories own Prisma calls [src/repositories/user-repository.ts:18-71].
- Testability: 3/5. There are focused tests for permission rejection, view scoping, state transitions, and validation [src/app/api/users/route.test.ts:14-29] [src/repositories/metric-view-repository.test.ts:18-44] [src/services/aggregation-job-state.test.ts:9-14] [src/lib/validation/event-schemas.test.ts:8-22], but the full job processing success/failure path is not covered.
- Maintainability: 4/5. The file layout is consistent and comments identify responsibility in many files [src/services/aggregation-job-service.ts:1-10] [src/repositories/daily-metric-rollup-repository.ts:1-10].
- Security posture: 3/5. Session tokens are opaque, hashed at rest, cookie-set as httpOnly, and checked on read [src/lib/auth/session.ts:24-49] [src/app/api/auth/login/route.ts:17-23], but password hashing uses a static salt and demo-oriented format [src/lib/auth/password.ts:13-39].
- Performance: 3/5. Rollups and indexes exist for metric reading [prisma/schema.prisma:97-115], but aggregation SQL groups raw events and needs production-scale attention [src/repositories/analytics-event-repository.ts:87-100].

## Performance Audit

Finding: `getMetricTrends` relies on repository ordering instead of sorting the final response explicitly [src/repositories/daily-metric-rollup-repository.ts:94-95] [src/services/metric-query-service.ts:95-99].

Corrected snippet:

```ts
// src/services/metric-query-service.ts:95-99
return Array.from(byDate.values())
  .sort((left, right) => left.date.localeCompare(right.date)) // Make API ordering explicit.
  .map((row) => ({
    date: row.date,
    totalEvents: row.totalEvents,
    totalRevenue: Number(row.totalRevenue),
  }));
```

Finding: job enqueue scans all historical jobs before finding an open job for one date [src/services/aggregation-job-service.ts:31-37] [src/repositories/aggregation-job-repository.ts:34-47]. At scale, this should become a targeted repository query.

Corrected snippet:

```ts
// New repository function near src/repositories/aggregation-job-repository.ts:50-59
export async function findOpenAggregationJobForDate(targetDate: Date, db?: DbClient) {
  return getDb(db).aggregationJobRun.findFirst({
    where: {
      targetDate,
      status: { in: ["QUEUED", "RUNNING"] },
    },
  });
}
```

## Security Audit

Finding: password hashing is a demo format with static salt [src/lib/auth/password.ts:13-18]. The current code does use `timingSafeEqual` [src/lib/auth/password.ts:21-37], which is good, but production would need per-user salts and a migration plan.

Corrected direction:

```ts
// Conceptual replacement for src/lib/auth/password.ts:13-18
// Store algorithm, salt, and derived hash per user so one leaked hash does not share a salt with every account.
const salt = randomBytes(16).toString("hex");
const hash = scryptSync(password, salt, 64).toString("hex");
return `scrypt:${salt}:${hash}`;
```

Finding: metric filter validation coerces dates but does not reject inverted ranges [src/lib/validation/metric-schemas.ts:13-19].

Corrected snippet:

```ts
// src/lib/validation/metric-schemas.ts:13-19
export const metricFilterSchema = z.object({
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  eventNames: z.array(z.string().min(2).max(64)).default([]),
  countries: z.array(z.string().length(2)).default([]),
  sourceIds: z.array(z.string().cuid()).default([]),
}).refine((value) => value.startDate <= value.endDate, {
  message: "startDate must be before or equal to endDate.",
  path: ["endDate"],
});
```

## TypeScript Discipline Review

The strongest TypeScript pattern is deriving `UserRole` and `Permission` from constant arrays [src/types/auth.ts:1-14]. The weakest pattern is duplicated API response types in hooks [src/hooks/use-jobs.ts:6-18] [src/hooks/use-metric-views.ts:7-23]. A future improvement would centralize DTO types near services or route contracts so UI hooks and route responses cannot drift.

## Custom Abstractions Inventory

- `withRouteGuard`: route-level session, permission, and error wrapper [src/lib/http/route-guards.ts:27-69].
- `jsonSuccess` and `jsonError`: standardized API envelopes [src/lib/http/api-response.ts:3-32].
- `AppError`: domain error with HTTP status and code [src/lib/http/app-error.ts:1-18].
- Prisma singleton: development-safe client reuse [src/lib/prisma/client.ts:17-25].
- Repository `getDb`: optional transaction client pattern [src/repositories/user-repository.ts:14-16].
- Job state guard: allowed transition state machine [src/services/aggregation-job-state.ts:13-37].
- Metric filter builder: client-side query-string construction [src/lib/utils/metric-filter.ts:11-41].

## Testing Assessment

Existing tests target high-risk slices: admin route authorization [src/app/api/users/route.test.ts:19-28], saved-view privacy scoping [src/repositories/metric-view-repository.test.ts:24-43], invalid job transitions [src/services/aggregation-job-state.test.ts:9-14], and ingestion payload validation [src/lib/validation/event-schemas.test.ts:8-22].

One complete runnable test for a risky untested behavior:

```ts
// Suggested file: src/lib/validation/metric-schemas.test.ts
import { describe, expect, it } from "vitest";
import { parseMetricFilterSearchParams } from "@/lib/validation/metric-schemas";

describe("parseMetricFilterSearchParams", () => {
  it("rejects filters whose end date comes before the start date", () => {
    const params = new URLSearchParams({
      startDate: "2026-04-20",
      endDate: "2026-04-10",
    });

    expect(() => parseMetricFilterSearchParams(params)).toThrow();
  });
});
```

This test will fail until the refinement in the security audit is implemented [src/lib/validation/metric-schemas.ts:13-42].

## Bug Injection Exercise

Do not modify production code. Use these as debugging drills.

1. Symptom: a viewer sees the Raw Events nav item. Test scenario: build a `VIEWER` session and assert `getNavigationItems("VIEWER")` excludes `/dashboard/events` [src/lib/auth/permissions.ts:37-60].
2. Symptom: processing the same date twice doubles revenue. Test scenario: run `replaceDailyRollupsForDate` twice and assert row count remains stable for the target date [src/repositories/daily-metric-rollup-repository.ts:27-56].
3. Symptom: a non-admin can see someone else's private metric view. Test scenario: assert repository `where` includes owner-or-shared for `ANALYST` [src/repositories/metric-view-repository.ts:46-56].
4. Symptom: login works but dashboard redirects back to login after refresh. Test scenario: verify cookie name, hash lookup, and session expiry path [src/app/api/auth/login/route.ts:17-23] [src/lib/auth/session.ts:38-49].
5. Symptom: a completed job goes back to running during a retry. Test scenario: assert `assertAggregationJobTransition("SUCCEEDED", "RUNNING")` throws [src/services/aggregation-job-state.ts:13-37].

## Git History Learning Exercise

This directory is not currently a Git repository, so these are realistic commit messages inferred from current code, not actual history.

1. `Add Prisma domain model for analytics operations`: would correspond to users, sessions, event sources, events, rollups, jobs, metric views, and audit logs [prisma/schema.prisma:47-161].
2. `Introduce session auth and role permissions`: would correspond to session helpers, password verification, and permission mapping [src/lib/auth/session.ts:21-110] [src/lib/auth/password.ts:13-39] [src/lib/auth/permissions.ts:13-60].
3. `Build rollup-backed dashboard metrics`: would correspond to metric hooks, routes, services, and rollup repository reads [src/hooks/use-dashboard-metrics.ts:24-40] [src/services/metric-query-service.ts:23-100].
4. `Add durable aggregation job processor`: would correspond to job routes, state machine, service, repository, and script [src/app/api/jobs/aggregation/route.ts:9-30] [src/services/aggregation-job-service.ts:27-208].
5. `Protect admin endpoints with route guard tests`: would correspond to `withRouteGuard` and the users route test [src/lib/http/route-guards.ts:27-69] [src/app/api/users/route.test.ts:14-29].

## If I Owned This Codebase

- Add a targeted open-job repository query. Effort: small. Impact: medium. Evidence: enqueue currently scans all jobs [src/services/aggregation-job-service.ts:31-37].
- Add metric filter range validation. Effort: small. Impact: medium. Evidence: schema coerces dates but lacks range refinement [src/lib/validation/metric-schemas.ts:13-19].
- Centralize API DTO types. Effort: medium. Impact: medium. Evidence: hooks duplicate response shapes [src/hooks/use-dashboard-metrics.ts:11-22] [src/hooks/use-jobs.ts:6-18].
- Add integration tests for job processing success and failure. Effort: medium. Impact: high. Evidence: current tests cover state transition only [src/services/aggregation-job-state.test.ts:9-14].
- Replace demo password hashing before production. Effort: medium. Impact: high. Evidence: static salt and demo prefix [src/lib/auth/password.ts:13-18].
- Introduce a real background worker or queue for jobs. Effort: large. Impact: high at traffic scale. Evidence: processing is route/script invoked [src/app/api/internal/jobs/process-next/route.ts:5-16] [scripts/process-queued-jobs.ts:4-26].

