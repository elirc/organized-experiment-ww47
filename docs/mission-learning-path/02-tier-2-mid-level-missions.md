## Tier 2 Mid-Level Missions

### Mission 9: State Has a Home and a Reason
**Tier:** Mid-Level
**Time Estimate:** 40 minutes
**Goal:** Separate local UI state from server state.
**The Concept:** In the control room, the date picker is a local knob, but job history is a live monitor fed by the backend [src/components/dashboard/jobs-panel.tsx:21-27].
**Design Intent Before You Read the Code:** Local state should store temporary input; React Query should store server data; mutations should refresh affected monitors.
**Find It In The Code:** Open `src/components/dashboard/jobs-panel.tsx:21-65` and `src/hooks/use-jobs.ts:20-59`.

```tsx
// src/components/dashboard/jobs-panel.tsx:21-27
const [targetDate, setTargetDate] = useState(formatISO(subDays(new Date(), 1), { representation: "date" })); // Local form state.
const jobsQuery = useAggregationJobs(); // Server state.
const enqueueMutation = useEnqueueAggregationJob(); // Server write.
const processMutation = useProcessNextJob(); // Server write with wider invalidation.
```

**The Aha Moment:** State belongs where its source of truth lives.
**Socratic Checkpoint:** Which state is local? Which state is server-owned? Why does processing invalidate metrics? What stale UI bug would happen without invalidation? Why should the component not store job history in `useState`?
**How to self-grade:** Strong answers cite local date state [src/components/dashboard/jobs-panel.tsx:21-24], server hooks [src/hooks/use-jobs.ts:20-59], and invalidation [src/hooks/use-jobs.ts:54-58].
**Connects To:** Mission 10 because hooks package server state; Mission 11 because mutations are side effects.

### Mission 10: The Custom Hook Ecosystem
**Tier:** Mid-Level
**Time Estimate:** 45 minutes
**Goal:** Compare query hooks and mutation hooks across the app.
**The Concept:** Hooks are the app's data courier routes. Each courier knows one API destination and one cache label [src/hooks/use-users.ts:15-35] [src/hooks/use-metric-views.ts:25-52].
**Design Intent Before You Read the Code:** Hooks should isolate fetch details, provide stable query keys, and invalidate after writes.
**Find It In The Code:** Open `src/hooks/use-users.ts:15-35`, `src/hooks/use-metric-views.ts:25-52`, and `src/hooks/use-dashboard-metrics.ts:24-40`.

```ts
// src/hooks/use-users.ts:22-35
export function useUpdateUserRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { userId: string; role: UserRole }) =>
      fetchJson<DashboardUser>("/api/users", { method: "PATCH", body: JSON.stringify(payload) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["dashboard-users"] }); // Refresh list after role change.
    },
  });
}
```

**The Aha Moment:** A custom hook is an API contract plus cache behavior in one reusable place.
**Socratic Checkpoint:** Which hooks only read? Which hooks write? Which query keys exist? Which mutation invalidates multiple query keys? Where are response types declared?
**How to self-grade:** Strong answers cite users hook [src/hooks/use-users.ts:15-35], metric view hook [src/hooks/use-metric-views.ts:25-52], metric hooks [src/hooks/use-dashboard-metrics.ts:24-40], and job invalidation [src/hooks/use-jobs.ts:54-58].
**Connects To:** Mission 12 because hooks mirror API contracts.

### Mission 11: Side Effects Are Promises to the System
**Tier:** Mid-Level
**Time Estimate:** 45 minutes
**Goal:** Trace writes and their cleanup/invalidation obligations.
**The Concept:** A side effect is a promise: if the operator presses a button, the system must persist the action, audit it, and refresh affected displays [src/services/aggregation-job-service.ts:47-64] [src/hooks/use-jobs.ts:36-58].
**Design Intent Before You Read the Code:** Mutations should not only "do the thing"; they should keep the rest of the app truthful.
**Find It In The Code:** Open `src/hooks/use-jobs.ts:27-59`, `src/services/aggregation-job-service.ts:47-64`, and `src/repositories/audit-log-repository.ts:19-48`.

```ts
// src/services/aggregation-job-service.ts:47-64
return prisma.$transaction(async (tx) => {
  const job = await createQueuedAggregationJob(targetDate, input.actorUserId, tx); // Durable work record.
  await createAuditLog({ // Evidence that an operator queued the job.
    actorUserId: input.actorUserId,
    action: "JOB_ENQUEUED",
    entityType: "AggregationJobRun",
    entityId: job.id,
    detail: { targetDate: targetDate.toISOString() },
  }, tx);
  return job;
});
```

**The Aha Moment:** A successful write is not complete until persistence, audit, and cache truth all agree.
**Socratic Checkpoint:** What side effects happen when a job is enqueued? Why are job creation and audit in one transaction? What cache key is invalidated? What changes after processing a job? What user-visible stale state could remain?
**How to self-grade:** Strong answers cite enqueue transaction [src/services/aggregation-job-service.ts:47-64], audit creation [src/repositories/audit-log-repository.ts:19-48], enqueue invalidation [src/hooks/use-jobs.ts:36-38], and process invalidation [src/hooks/use-jobs.ts:54-58].
**Connects To:** Mission 14 because the full trace is a chain of side effects.

### Mission 12: The Full API Contract
**Tier:** Mid-Level
**Time Estimate:** 60 minutes
**Goal:** Build a mental table of all REST endpoints.
**The Concept:** API contracts are the service counter menu: each endpoint states who may order, what input shape is allowed, and what response is returned [src/lib/http/api-response.ts:3-32].
**Design Intent Before You Read the Code:** Routes should use validation schemas, permission guards, service calls, and response envelopes consistently.
**Find It In The Code:** Open `src/app/api/*/*/route.ts` files listed in the repo and compare with validation schemas under `src/lib/validation` [src/lib/validation/auth-schemas.ts:13-16] [src/lib/validation/event-schemas.ts:13-22] [src/lib/validation/job-schemas.ts:13-19].

```ts
// src/app/api/metric-views/route.ts:17-26
export const POST = withRouteGuard(
  { permission: "create_metric_views" }, // Who may call.
  async ({ request, session }) => {
    const payload = metricViewCreateSchema.parse(await request.json()); // What input is allowed.
    const view = await createSavedMetricView(session, payload); // What business action happens.
    return jsonSuccess(view, { status: 201 }); // What response shape returns.
  },
);
```

**The Aha Moment:** The route file should let you answer permission, input, action, and output in under a minute.
**Socratic Checkpoint:** Which endpoints are unauthenticated? Which require `manage_jobs`? Which use query strings? Which use JSON bodies? Which return status 201?
**How to self-grade:** Strong answers cite login [src/app/api/auth/login/route.ts:9-25], ingestion [src/app/api/events/route.ts:7-32], jobs [src/app/api/jobs/aggregation/route.ts:9-30], metric routes [src/app/api/metrics/overview/route.ts:6-14], and metric views [src/app/api/metric-views/route.ts:9-26].
**Connects To:** Mission 13 because route guards shape most contracts.

### Mission 13: The Middleware Chain
**Tier:** Mid-Level
**Time Estimate:** 50 minutes
**Goal:** Understand how `withRouteGuard` behaves like route-level middleware.
**The Concept:** The guard is the security checkpoint before the reporting desk. It checks the badge, checks the permission, then standardizes failures [src/lib/http/route-guards.ts:27-69].
**Design Intent Before You Read the Code:** Every protected endpoint should share consistent session, permission, validation, app-error, and unknown-error behavior.
**Find It In The Code:** Open `src/lib/http/route-guards.ts:27-69` and `src/app/api/users/route.ts:9-29`.

```ts
// src/lib/http/route-guards.ts:31-50
return async function guardedRoute(request: Request) {
  const session = await getRequestSession(request); // Decode and validate cookie-backed session.
  if (!session) return jsonError(401, "UNAUTHENTICATED", "A valid session is required.");
  if (options.permission && !hasPermission(session.role, options.permission)) {
    return jsonError(403, "FORBIDDEN", `Role ${session.role} cannot perform this action.`);
  }
  return await handler({ request, session }); // Only now does route-specific logic run.
};
```

**The Aha Moment:** Centralized guard logic prevents every route from inventing slightly different security behavior.
**Socratic Checkpoint:** How does the guard find a session? What happens without a session? What happens without permission? Which errors become 400? Which errors become domain status codes?
**How to self-grade:** Strong answers cite session resolution [src/lib/auth/session.ts:61-69], guard branches [src/lib/http/route-guards.ts:31-66], and a guarded route [src/app/api/users/route.ts:9-29].
**Connects To:** Mission 19 because many bugs are permission bugs.

### Mission 14: End-to-End Feature Trace
**Tier:** Mid-Level
**Time Estimate:** 75 minutes
**Goal:** Trace processing a queued aggregation job from button to UI refresh.
**The Concept:** This is the daily batch conveyor belt: an operator starts one job, the backend claims it, raw events become rollups, and dashboard monitors refresh [src/components/dashboard/jobs-panel.tsx:58-65] [src/services/aggregation-job-service.ts:71-206].
**Design Intent Before You Read the Code:** No single file should do everything. The trace should cross UI, hook, route, guard, service, repository, database, response, and invalidation.
**Find It In The Code:** Open `src/components/dashboard/jobs-panel.tsx:58-65`, `src/hooks/use-jobs.ts:42-59`, `src/app/api/internal/jobs/process-next/route.ts:5-16`, `src/services/aggregation-job-service.ts:71-206`, `src/repositories/analytics-event-repository.ts:82-100`, and `src/repositories/daily-metric-rollup-repository.ts:27-56`.

```ts
// src/services/aggregation-job-service.ts:128-174
try {
  const summaryRows = await summarizeEventsForUtcDay(targetDate, endDate); // Raw events become aggregate rows.
  await prisma.$transaction(async (tx) => {
    await replaceDailyRollupsForDate(targetDate, summaryRows.map((row) => ({
      ...row,
      bucketDate: targetDate,
      totalRevenue: row.totalRevenue instanceof Prisma.Decimal ? row.totalRevenue : new Prisma.Decimal(row.totalRevenue),
      lastAggregatedAt: new Date(),
    })), tx); // Idempotent replacement for the reporting date.
    assertAggregationJobTransition("RUNNING", "SUCCEEDED"); // State machine check.
    await updateAggregationJob(claimedJob.id, { status: "SUCCEEDED", completedAt: new Date(), errorMessage: null, updatedById: input.actorUserId ?? claimedJob.createdById }, tx);
    await createAuditLog({ actorUserId: input.actorUserId, action: "JOB_COMPLETED", entityType: "AggregationJobRun", entityId: claimedJob.id, detail: { targetDate: targetDate.toISOString(), rowsCreated: summaryRows.length } }, tx);
  });
  return findAggregationJobById(claimedJob.id); // Route returns the updated job.
}
```

**The Aha Moment:** A feature trace is a chain of ownership boundaries, not a search for one magic file.
**Socratic Checkpoint:** Where does the click happen? Which hook sends HTTP? Which route requires permission? How is work claimed? Which SQL creates summaries? Why replace rollups? Which queries are invalidated?
**How to self-grade:** Strong answers cite every link: UI [src/components/dashboard/jobs-panel.tsx:58-65], hook [src/hooks/use-jobs.ts:42-59], route [src/app/api/internal/jobs/process-next/route.ts:5-16], claim [src/services/aggregation-job-service.ts:74-99], SQL [src/repositories/analytics-event-repository.ts:82-100], replacement [src/repositories/daily-metric-rollup-repository.ts:27-56], invalidation [src/hooks/use-jobs.ts:54-58].
**Connects To:** Mission 21 because performance risk lives inside this trace.

### Mission 15: Read the Diff Like an Engineer
**Tier:** Mid-Level
**Time Estimate:** 45 minutes
**Goal:** Practice reviewing a realistic role change.
**The Concept:** A diff is not just changed lines. It is a proposed new reality for the system [src/types/auth.ts:1-14] [src/lib/auth/permissions.ts:13-60].
**Design Intent Before You Read the Code:** When a role changes, schema, TypeScript, validation, permissions, navigation, seed data, and tests may all need alignment.
**Find It In The Code:** Open `src/types/auth.ts:1-14`, `prisma/schema.prisma:10-15`, `src/lib/auth/permissions.ts:13-60`, and `src/lib/validation/user-schemas.ts:13-16`.

```ts
// Review anchor: src/lib/auth/permissions.ts:13-25
const rolePermissions: Record<UserRole, Permission[]> = {
  ADMIN: [/* all permissions */],
  ANALYST: ["view_metrics", "view_raw_events", "create_metric_views"],
  INGESTOR: ["manage_jobs", "ingest_events"],
  VIEWER: ["view_metrics", "create_metric_views"],
}; // A new role must be represented here or authorization logic drifts.
```

**The Aha Moment:** Cross-file consistency is the main thing you are reviewing.
**Socratic Checkpoint:** Which files must change for a new role? Which tests should change? What user-visible nav changes? What API access changes? What migration risk exists?
**How to self-grade:** Strong answers cite role enum [prisma/schema.prisma:10-15], TS role list [src/types/auth.ts:1-3], permission map [src/lib/auth/permissions.ts:13-25], validation enum [src/lib/validation/user-schemas.ts:13-16], and route tests [src/app/api/users/route.test.ts:14-29].
**Connects To:** Mission 18 because diffs reveal architecture decisions.

### Mission 16: Composition Over Inheritance
**Tier:** Mid-Level
**Time Estimate:** 35 minutes
**Goal:** See how the app composes behavior with wrappers, hooks, and child components.
**The Concept:** The dashboard is assembled from small instruments and shared safety gates, not inherited base classes [src/components/dashboard/dashboard-overview.tsx:105-112] [src/lib/http/route-guards.ts:27-69].
**Design Intent Before You Read the Code:** Reusable behavior should be composed where it makes responsibilities clearer.
**Find It In The Code:** Open `src/app/dashboard/layout.tsx:4-12`, `src/components/dashboard/dashboard-shell.tsx:20-124`, `src/components/dashboard/dashboard-overview.tsx:105-112`, and `src/lib/http/route-guards.ts:27-69`.

```tsx
// src/app/dashboard/layout.tsx:9-11
const session = await requirePageSession(); // Compose auth helper.
return <DashboardShell session={session}>{children}</DashboardShell>; // Compose shell around nested pages.

// src/components/dashboard/dashboard-overview.tsx:105-112
function MetricCard({ label, value }: { label: string; value: string }) {
  return <div className="panel-card"><p>{label}</p><p>{value}</p></div>; // Compose repeated UI shape.
}
```

**The Aha Moment:** Composition lets each piece stay small while the page still feels complete.
**Socratic Checkpoint:** Where is layout composition used? Where is wrapper composition used? Where is component composition used? Why no base controller class? What duplication remains?
**How to self-grade:** Strong answers cite dashboard layout [src/app/dashboard/layout.tsx:4-12], shell children [src/components/dashboard/dashboard-shell.tsx:20-26], metric card [src/components/dashboard/dashboard-overview.tsx:105-112], and route guard wrapper [src/lib/http/route-guards.ts:27-69].
**Connects To:** Mission 18 because composition choices are architecture decisions.

### Mission 17: TypeScript's Hidden Work
**Tier:** Mid-Level
**Time Estimate:** 45 minutes
**Goal:** Understand where TypeScript prevents classes of bugs.
**The Concept:** TypeScript is the dashboard's calibration system: it catches mismatched labels before a reading reaches operators [src/types/auth.ts:1-23].
**Design Intent Before You Read the Code:** Types should carry intent across UI, hooks, routes, and services.
**Find It In The Code:** Open `src/hooks/use-jobs.ts:6-18`, `src/lib/http/client.ts:15-33`, `src/lib/validation/metric-schemas.ts:13-42`, and `src/types/db.ts:1-3`.

```ts
// src/hooks/use-jobs.ts:6-18
type AggregationJob = {
  id: string;
  targetDate: string; // Serialized date as received by browser.
  status: "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED"; // UI cannot accidentally render an unknown status without changing the type.
  createdBy: { name: string; email: string };
};

// src/types/db.ts:1-3
export type DbClient = PrismaClient | Prisma.TransactionClient; // Repositories work inside and outside transactions.
```

**The Aha Moment:** Some architecture is encoded in types rather than in folders.
**Socratic Checkpoint:** Which status values can a job have? Why are browser dates strings? How does `fetchJson<T>` know the return type? Why does `DbClient` matter? Where do runtime validators complement TypeScript?
**How to self-grade:** Strong answers cite hook DTOs [src/hooks/use-jobs.ts:6-18], API client generic [src/lib/http/client.ts:15-33], runtime validation [src/lib/validation/metric-schemas.ts:13-42], and transaction type [src/types/db.ts:1-3].
**Connects To:** Mission 23 because tests should protect runtime behavior types cannot prove.

