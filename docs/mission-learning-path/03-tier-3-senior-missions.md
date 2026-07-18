## Tier 3 Senior Missions

### Mission 18: Reverse-Engineer the Architecture Decisions
**Tier:** Senior
**Time Estimate:** 60 minutes
**Goal:** Infer why the app chose Prisma, REST, rollups, route guards, and service/repository layering.
**The Concept:** Architecture is the story of tradeoffs. This app chooses explicit boundaries so operators can trust the analytics pipeline [README.md:14-17].
**Design Intent Before You Read the Code:** Identify decisions by looking for repeated patterns, not comments alone.
**Find It In The Code:** Open `README.md:14-17`, `src/lib/http/route-guards.ts:27-69`, `src/services/metric-query-service.ts:23-100`, and `src/repositories/daily-metric-rollup-repository.ts:27-95`.

```text
REST routes -> validation -> guard -> service -> repository -> Prisma
Evidence:
- Route boundary: src/app/api/metrics/overview/route.ts:6-14
- Guard boundary: src/lib/http/route-guards.ts:27-69
- Service math: src/services/metric-query-service.ts:23-100
- Repository queries: src/repositories/daily-metric-rollup-repository.ts:58-95
```

**The Aha Moment:** The architecture optimizes for traceability and teaching, not minimum file count.
**Socratic Checkpoint:** Why REST over tRPC here? Why Prisma over direct SQL everywhere? Why rollups? Why service/repository layering? Why central guards?
**How to self-grade:** Strong answers cite README rationale [README.md:14-17], schema breadth [prisma/schema.prisma:47-161], route guard [src/lib/http/route-guards.ts:27-69], and rollup read path [src/services/metric-query-service.ts:23-100].
**Connects To:** Mission 19 because decisions define failure modes.

### Mission 19: Find the Bugs Before They Happen
**Tier:** Senior
**Time Estimate:** 60 minutes
**Goal:** Predict bugs from boundaries and invariants.
**The Concept:** Senior debugging starts before symptoms. You look where money, permissions, identity, and state transitions meet [src/services/user-service.ts:38-49] [src/services/aggregation-job-state.ts:13-37].
**Design Intent Before You Read the Code:** Search for invariants: final admin, owner privacy, token hashing, job transitions, idempotent rollups.
**Find It In The Code:** Open `src/services/user-service.ts:38-49`, `src/repositories/metric-view-repository.ts:46-56`, `src/lib/auth/session.ts:24-49`, and `src/repositories/daily-metric-rollup-repository.ts:27-56`.

```ts
// src/repositories/metric-view-repository.ts:46-56
where:
  session.role === "ADMIN"
    ? undefined // Admin sees all saved views.
    : {
        OR: [
          { ownerUserId: session.userId }, // Private ownership path.
          { visibility: "SHARED" }, // Shared collaboration path.
        ],
      },
```

**The Aha Moment:** The most expensive bugs hide where a missing condition looks harmless.
**Socratic Checkpoint:** What happens if owner scoping disappears? What happens if rollups append on rerun? What happens if session expiry is not checked on read? What happens if last-admin protection is removed? What happens if illegal job transitions pass?
**How to self-grade:** Strong answers cite owner scope [src/repositories/metric-view-repository.ts:46-56], rollup replacement [src/repositories/daily-metric-rollup-repository.ts:27-56], session expiry [src/lib/auth/session.ts:47-49], last-admin protection [src/services/user-service.ts:38-49], and state machine [src/services/aggregation-job-state.ts:13-37].
**Connects To:** Mission 20 because you will turn predictions into bug scenarios.

### Mission 20: The Bug Injection Challenge
**Tier:** Senior
**Time Estimate:** 75 minutes
**Goal:** Practice diagnosing bugs from symptoms without touching production code.
**The Concept:** A bug report is a smoke signal. Your job is to find which layer can produce that smoke [src/hooks/use-jobs.ts:54-58] [src/services/aggregation-job-service.ts:175-205].
**Design Intent Before You Read the Code:** Build a test scenario before proposing a fix.
**Find It In The Code:** Open `src/app/api/users/route.test.ts:19-28`, `src/repositories/metric-view-repository.test.ts:24-43`, and `src/services/aggregation-job-state.test.ts:9-14`.

```ts
// src/services/aggregation-job-state.test.ts:9-14
it("rejects moving a succeeded job back to running", () => {
  expect(() => assertAggregationJobTransition("SUCCEEDED", "RUNNING")).toThrow(AppError);
}); // The test encodes the invariant as a symptom-prevention rule.
```

**The Aha Moment:** A good bug exercise describes user-visible failure and the smallest proof that would catch it.
**Socratic Checkpoint:** Which layer should a permission bug test? Which layer should a state-machine bug test? Which layer should a validation bug test? Which layer should a stale UI bug test? Why avoid editing production code during the exercise?
**How to self-grade:** Strong answers match symptom to layer and cite existing tests [src/app/api/users/route.test.ts:19-28] [src/repositories/metric-view-repository.test.ts:24-43] [src/lib/validation/event-schemas.test.ts:8-22].
**Connects To:** Mission 23 because missing tests are future bug injections.

### Mission 21: Performance X-Ray
**Tier:** Senior
**Time Estimate:** 60 minutes
**Goal:** Identify hot paths and scaling risks.
**The Concept:** Performance is about where the app repeatedly scans, groups, serializes, or refreshes data [src/repositories/analytics-event-repository.ts:87-100].
**Design Intent Before You Read the Code:** The dashboard should read small rollup tables, while raw-event scans should be bounded or batch-oriented.
**Find It In The Code:** Open `prisma/schema.prisma:97-115`, `src/repositories/analytics-event-repository.ts:82-100`, `src/repositories/daily-metric-rollup-repository.ts:58-95`, and `src/services/aggregation-job-service.ts:31-37`.

```sql
-- src/repositories/analytics-event-repository.ts:87-100
SELECT DATE("occurredAt") AS "bucketDate",
       "eventName",
       "sourceId",
       "country",
       COUNT(*)::int AS "totalEvents",
       COUNT(DISTINCT COALESCE("userExternalId", "id"))::int AS "totalUniqueActors",
       COALESCE(SUM("revenueAmount"), 0)::numeric AS "totalRevenue"
FROM "AnalyticsEvent"
WHERE "occurredAt" >= ${startDate}
  AND "occurredAt" < ${endDate}
GROUP BY DATE("occurredAt"), "eventName", "sourceId", "country";
```

**The Aha Moment:** The expensive raw-event work is intentionally moved behind jobs so dashboard reads stay cheap.
**Socratic Checkpoint:** Which indexes support raw events? Which index supports rollups? Where could job enqueue become slow? Where could trend ordering become implicit? Which query should you profile first at scale?
**How to self-grade:** Strong answers cite event indexes [prisma/schema.prisma:97-98], rollup unique/index [prisma/schema.prisma:113-114], raw SQL [src/repositories/analytics-event-repository.ts:87-100], rollup read [src/repositories/daily-metric-rollup-repository.ts:58-95], and open-job scan [src/services/aggregation-job-service.ts:31-37].
**Connects To:** Mission 22 because performance and security both live at boundaries.

### Mission 22: The Security Audit
**Tier:** Senior
**Time Estimate:** 75 minutes
**Goal:** Audit auth, authorization, source keys, and sensitive writes.
**The Concept:** Security in this app is a chain: cookie token, token hash, session expiry, permission mapping, route guard, and service invariants [src/lib/auth/session.ts:24-89] [src/lib/http/route-guards.ts:27-69].
**Design Intent Before You Read the Code:** Do not stop at "the UI hides it." Inspect the server boundary and the data write.
**Find It In The Code:** Open `src/lib/auth/password.ts:13-39`, `src/lib/auth/session.ts:24-110`, `src/lib/http/route-guards.ts:35-45`, and `src/services/event-ingestion-service.ts:27-31`.

```ts
// src/app/api/auth/login/route.ts:17-23
response.cookies.set(SESSION_COOKIE_NAME, result.sessionToken, {
  httpOnly: true, // JavaScript cannot read the cookie.
  sameSite: "lax", // Helps against cross-site request abuse.
  secure: process.env.NODE_ENV === "production", // HTTPS-only in production.
  expires: result.expiresAt,
  path: "/",
});
```

**The Aha Moment:** Good security review follows the credential from creation to every place it is trusted.
**Socratic Checkpoint:** How is the session token generated? Is the raw token stored? Where is expiry enforced? Which route is source-key protected instead of session-protected? What password hashing concern exists?
**How to self-grade:** Strong answers cite token creation/hash [src/lib/auth/session.ts:24-45], expiry read [src/lib/auth/session.ts:47-49], cookie flags [src/app/api/auth/login/route.ts:17-23], source-key lookup [src/services/event-ingestion-service.ts:27-31], and static password salt [src/lib/auth/password.ts:13-18].
**Connects To:** Mission 23 because security findings deserve tests.

### Mission 23: Write the Test That Doesn't Exist
**Tier:** Senior
**Time Estimate:** 60 minutes
**Goal:** Propose a focused test for a risky untested behavior.
**The Concept:** Tests are tripwires around invariants. Put them where a future change would accidentally break trust [src/repositories/metric-view-repository.test.ts:24-43].
**Design Intent Before You Read the Code:** Test behavior, not implementation trivia.
**Find It In The Code:** Open `src/lib/validation/metric-schemas.ts:13-42`, `src/services/user-service.ts:38-49`, and current tests under `src/**/*.test.ts`.

```ts
// Suggested test, modeled after src/lib/validation/event-schemas.test.ts:8-22
it("rejects an inverted metric date range", () => {
  const params = new URLSearchParams({ startDate: "2026-04-20", endDate: "2026-04-10" });
  expect(() => parseMetricFilterSearchParams(params)).toThrow();
}); // This documents the desired behavior before implementation.
```

**The Aha Moment:** The best missing test usually protects a rule the code currently implies but does not enforce.
**Socratic Checkpoint:** What is the risky behavior? Which layer should own the test? What fixture or mock is needed? What bug would the test catch? Would the test fail today?
**How to self-grade:** Strong answers cite current validation gap [src/lib/validation/metric-schemas.ts:13-42], existing test style [src/lib/validation/event-schemas.test.ts:8-22], and a concrete expected failure.
**Connects To:** Mission 24 because tests and history tell the maintenance story.

### Mission 24: The Git History Tells a Story
**Tier:** Senior
**Time Estimate:** 45 minutes
**Goal:** Learn to infer evolution even when real Git history is unavailable.
**The Concept:** A mature engineer reads commit history like a product timeline. Here, the directory is not a Git repo, so you simulate plausible history from current architecture.
**Design Intent Before You Read the Code:** Commit messages should reveal architectural sequence and risk, not just "update files."
**Find It In The Code:** Open `README.md:1-17`, `prisma/schema.prisma:47-161`, `src/lib/auth/permissions.ts:13-60`, `src/services/aggregation-job-service.ts:27-208`, and `src/app/api/users/route.test.ts:14-29`.

```text
Plausible commit: Add durable daily aggregation jobs
Evidence:
- Job model in schema: prisma/schema.prisma:117-134
- State machine: src/services/aggregation-job-state.ts:13-37
- Processing service: src/services/aggregation-job-service.ts:71-206
- Operator UI: src/components/dashboard/jobs-panel.tsx:21-105
```

**The Aha Moment:** History is useful when it explains why boundaries exist and what risk was being reduced.
**Socratic Checkpoint:** Which feature likely came first? Which commit likely introduced auth? Which commit likely introduced rollups? Which commit likely added tests? Which current gap would deserve the next commit?
**How to self-grade:** Strong answers cite schema [prisma/schema.prisma:47-161], auth [src/lib/auth/session.ts:21-110], rollups [src/services/metric-query-service.ts:23-100], tests [src/app/api/users/route.test.ts:14-29], and a concrete next improvement.
**Connects To:** Mission 25 because senior history becomes better workflow documentation.

