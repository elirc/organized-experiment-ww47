# Junior Engineer Guide

## Setup and Run

The root README gives the happy path: copy `.env.example` to `.env`, point `DATABASE_URL` at PostgreSQL, install dependencies, push the Prisma schema, seed the database, and start Next.js [README.md:19-26]. The only required environment variable shown is `DATABASE_URL` [.env.example:1].

Commands:

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```

Useful scripts:

- `npm run lint` runs ESLint over the repo [package.json:5-16].
- `npm run test` runs Vitest [package.json:10].
- `npm run test:run` runs Vitest with coverage [package.json:11].
- `npm run jobs:process-once` processes one queued aggregation job through the script entry point [package.json:15] [scripts/process-queued-jobs.ts:4-26].

What is missing: there is no Docker Compose file or checked-in PostgreSQL bootstrap script in the inspected file list, so the database must already exist or be created outside this repo [README.md:21-25] [.env.example:1].

## Top-Level Folder Orientation

- `src/app`: Next.js App Router pages and API route handlers, including dashboard pages and REST endpoints [src/app/dashboard/page.tsx:5-25] [src/app/api/metrics/overview/route.ts:6-14].
- `src/components`: reusable UI pieces such as dashboard panels, login form, and query provider [src/components/dashboard/dashboard-overview.tsx:15-103] [src/components/forms/login-form.tsx:16-94].
- `src/hooks`: React Query hooks used by client components [src/hooks/use-dashboard-metrics.ts:24-40].
- `src/lib`: shared infrastructure for auth, HTTP responses, validation, Prisma, and utilities [src/lib/http/route-guards.ts:27-69] [src/lib/prisma/client.ts:17-25].
- `src/services`: business workflows that coordinate repositories, transactions, and audit logs [src/services/aggregation-job-service.ts:27-208].
- `src/repositories`: Prisma query wrappers and persistence functions [src/repositories/daily-metric-rollup-repository.ts:27-95].
- `src/types`: shared TypeScript contracts such as roles, permissions, sessions, and database client type [src/types/auth.ts:1-23] [src/types/db.ts:1-3].
- `prisma`: schema and seed script [prisma/schema.prisma:1-161] [prisma/seed.ts:70-297].
- `scripts`: operational scripts such as processing one queued job [scripts/process-queued-jobs.ts:1-26].

## One Level Deeper

Frontend folders:

- `src/app/dashboard`: server pages that call `requirePageSession` before rendering a client panel [src/app/dashboard/events/page.tsx:4-23] [src/app/dashboard/jobs/page.tsx:4-22] [src/app/dashboard/views/page.tsx:4-22].
- `src/components/dashboard`: browser-rendered panels that call hooks and render dashboard surfaces [src/components/dashboard/jobs-panel.tsx:21-105] [src/components/dashboard/metric-views-panel.tsx:17-102].
- `src/hooks`: one hook file per API area, each using `fetchJson` and React Query [src/hooks/use-users.ts:15-35] [src/hooks/use-jobs.ts:20-59].

Backend folders:

- `src/app/api`: REST route handlers. Most protected endpoints use `withRouteGuard`, while login/logout and machine ingestion have custom handling [src/app/api/users/route.ts:9-29] [src/app/api/auth/login/route.ts:9-49] [src/app/api/events/route.ts:7-32].
- `src/services`: business rules. Examples include last-admin protection [src/services/user-service.ts:38-49], source-key verification [src/services/event-ingestion-service.ts:27-31], and job state transitions [src/services/aggregation-job-service.ts:71-205].
- `src/repositories`: database access. Repositories select only needed fields for UI endpoints [src/repositories/analytics-event-repository.ts:49-69] and accept transaction clients for service workflows [src/repositories/audit-log-repository.ts:19-48].

## Frontend Entry Point Walkthrough

```tsx
// src/app/layout.tsx:22-37
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} ${plexMono.variable} h-full antialiased`}>
      {/* Global background and text color come from CSS variables in globals.css:3-10. */}
      <body className="min-h-full bg-[var(--surface)] text-[var(--ink)]">
        {/* QueryProvider makes React Query hooks work anywhere below this root. */}
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
```

The home route is a traffic director: it reads the page session and redirects authenticated users to `/dashboard` or unauthenticated users to `/login` [src/app/page.tsx:4-8].

## Backend Entry Point Walkthrough

```ts
// src/app/api/jobs/aggregation/route.ts:17-30
export const POST = withRouteGuard(
  { permission: "manage_jobs" }, // Only roles with manage_jobs can enqueue jobs.
  async ({ request, session }) => {
    const payload = enqueueAggregationJobSchema.parse(await request.json());
    // The actor comes from the trusted session, not from the client body.
    const job = await enqueueDailyAggregationJob({
      targetDate: payload.targetDate,
      actorUserId: session.userId,
    });

    return jsonSuccess(job, { status: 201 });
  },
);
```

This route is a small HTTP adapter. Validation happens at the boundary [src/lib/validation/job-schemas.ts:13-19], authorization happens in the wrapper [src/lib/http/route-guards.ts:35-45], and duplicate-job business logic lives in the service [src/services/aggregation-job-service.ts:31-45].

## TypeScript Orientation

- Literal arrays become unions: `userRoles` and `permissions` use `as const`, then derive `UserRole` and `Permission` from those arrays [src/types/auth.ts:1-14].
- API envelopes are discriminated unions: `fetchJson` expects either `{ ok: true, data }` or `{ ok: false, error }` [src/lib/http/client.ts:1-13].
- Client filter data is a typed object of strings and arrays [src/lib/utils/metric-filter.ts:3-9], while server validation turns dates into `Date` instances [src/lib/validation/metric-schemas.ts:13-19].
- Repository functions accept `DbClient`, which can be either a real Prisma client or a transaction client [src/types/db.ts:1-3].

## React Component Anatomy 1: Simple Metric Card

```tsx
// src/components/dashboard/dashboard-overview.tsx:105-112
function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel-card">
      {/* The parent decides what the metric means; this component only renders label/value. */}
      <p className="panel-eyebrow">{label}</p>
      {/* The value is already formatted before it reaches this component. */}
      <p className="mt-4 text-3xl font-extrabold tracking-tight">{value}</p>
    </div>
  );
}
```

## React Component Anatomy 2: Login Form

```tsx
// src/components/forms/login-form.tsx:16-45
export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@example.com");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); // Keep the browser from doing a full page reload.
    setError(null); // Clear stale server errors before trying again.

    startTransition(async () => {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error?.message ?? "Unable to sign in.");
        return;
      }

      router.push("/dashboard"); // Move to the protected app after cookie creation.
      router.refresh(); // Refresh server components so they see the new session.
    });
  }
}
```

## React Component Anatomy 3: Jobs Panel

```tsx
// src/components/dashboard/jobs-panel.tsx:21-65
export function JobsPanel() {
  const [targetDate, setTargetDate] = useState(
    formatISO(subDays(new Date(), 1), { representation: "date" }),
  );
  const jobsQuery = useAggregationJobs(); // Reads job history.
  const enqueueMutation = useEnqueueAggregationJob(); // Creates queued work.
  const processMutation = useProcessNextJob(); // Runs one queued job.

  return (
    <>
      <input
        type="date"
        value={targetDate}
        onChange={(event) => setTargetDate(event.target.value)}
      />
      <button
        disabled={enqueueMutation.isPending}
        onClick={() => enqueueMutation.mutate({ targetDate })}
        type="button"
      >
        {enqueueMutation.isPending ? "Queueing..." : "Enqueue job"}
      </button>
      <button
        disabled={processMutation.isPending}
        onClick={() => processMutation.mutate()}
        type="button"
      >
        {processMutation.isPending ? "Processing..." : "Process next queued job"}
      </button>
    </>
  );
}
```

## Backend Anatomy 1: Simple Guarded Read Route

```ts
// src/app/api/events/recent/route.ts:5-11
export const GET = withRouteGuard(
  { permission: "view_raw_events" }, // Only eligible roles can inspect raw events.
  async () => {
    const events = await getRecentAnalyticsEvents(); // Service fixes the limit at 25.
    return jsonSuccess(events); // Response shape stays consistent.
  },
);
```

## Backend Anatomy 2: Machine Ingestion Route

```ts
// src/app/api/events/route.ts:7-32
export async function POST(request: Request) {
  try {
    const payload = eventIngestionSchema.parse(await request.json());
    const createdEvent = await ingestAnalyticsEvent(payload);
    return jsonSuccess(createdEvent, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      // Bad shape: reject before source lookup or database write.
      return jsonError(400, "INVALID_INPUT", "Event payload is invalid.", {
        issues: error.issues,
      });
    }
    if (error instanceof AppError) {
      // Domain failure: invalid source key is converted to a structured response.
      return jsonError(error.status, error.code, error.message, error.details);
    }
    return jsonError(500, "INTERNAL_SERVER_ERROR", "Unexpected server failure.");
  }
}
```

## Backend Anatomy 3: Job Processing Service

```ts
// src/services/aggregation-job-service.ts:74-99
const claimedJob = await prisma.$transaction(async (tx) => {
  const nextJob = await findNextQueuedAggregationJob(tx);
  if (!nextJob) return null;

  assertAggregationJobTransition(nextJob.status, "RUNNING");

  const claimResult = await tx.aggregationJobRun.updateMany({
    where: {
      id: nextJob.id,
      status: "QUEUED", // Prevents a second processor from claiming the same row.
    },
    data: {
      status: "RUNNING",
      startedAt: new Date(),
      updatedById: input.actorUserId ?? nextJob.createdById,
    },
  });

  if (claimResult.count !== 1) return null; // Another processor won the race.
});
```

## Domain Glossary

- User: a dashboard account with role, password hash, sessions, metric views, jobs, and audit logs [prisma/schema.prisma:47-61].
- Role: one of `ADMIN`, `ANALYST`, `INGESTOR`, or `VIEWER` [prisma/schema.prisma:10-15] [src/types/auth.ts:1-3].
- Permission: a named capability such as `view_metrics`, `manage_jobs`, or `manage_users` [src/types/auth.ts:5-14].
- Session: a database row storing a hashed opaque token and expiry for a user [prisma/schema.prisma:63-72] [src/lib/auth/session.ts:24-45].
- Event source: a machine source with an ingestion key and active/disabled status [prisma/schema.prisma:74-82].
- Analytics event: a raw event with event name, time, page path, country, optional actor, optional revenue, and metadata [prisma/schema.prisma:84-99].
- Daily metric rollup: a precomputed reporting bucket by date, event, source, and country [prisma/schema.prisma:101-115].
- Aggregation job run: a durable work record that moves through queued, running, succeeded, or failed [prisma/schema.prisma:117-134] [src/services/aggregation-job-state.ts:13-37].
- Metric view: a saved reporting preset with filters, owner, and private/shared visibility [prisma/schema.prisma:136-147].
- Audit log: append-only evidence of security, ingestion, job, metric-view, and user-role actions [prisma/schema.prisma:149-161].

## Junior Socratic Checkpoint

1. Why does the root layout wrap children in `QueryProvider`?
2. What makes `/dashboard/jobs` protected before the panel renders?
3. Why does the app read rollups for dashboard metrics instead of raw events?
4. Which file decides whether a role can see the Jobs navigation item?
5. Why should the login service return the same error for unknown email and wrong password?
6. What happens when a non-admin tries to call `/api/users`?
7. Why does `createSavedMetricView` use `session.userId` instead of accepting `ownerUserId` from the client?

## How to Self-Grade

Strong answers cite `QueryProvider` creation [src/components/providers/query-provider.tsx:10-33], page guards [src/app/dashboard/jobs/page.tsx:4-6], rollup-based services [src/services/metric-query-service.ts:23-100], permission mapping [src/lib/auth/permissions.ts:37-60], auth error handling [src/services/auth-service.ts:27-39], route guard rejection [src/lib/http/route-guards.ts:35-45], and session-derived ownership [src/services/metric-view-service.ts:37-45]. Partial answers name concepts but cannot point to files. Weak answers explain only what the UI appears to do.

