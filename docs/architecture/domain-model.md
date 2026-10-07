# Domain Model

```mermaid
erDiagram
  User ||--o{ Session : owns
  User ||--o{ MetricView : creates
  User ||--o{ AggregationJobRun : queues
  User ||--o{ AuditLog : acts_in
  EventSource ||--o{ AnalyticsEvent : receives
  EventSource ||--o{ DailyMetricRollup : summarized_into
  AnalyticsEvent }o--|| EventSource : belongs_to
  DailyMetricRollup }o--|| EventSource : belongs_to
```

## Entities

### User

- Schema/model: `prisma/schema.prisma` — `model User`
- Primary service owner: `src/services/auth-service.ts` for login/logout and `src/services/user-service.ts` for admin role changes
- Key relationships: sessions, saved metric views, queued jobs, audit logs

### Session

- Schema/model: `prisma/schema.prisma` — `model Session`
- Primary service owner: `src/services/auth-service.ts` and `src/lib/auth/session.ts`
- Purpose: browser session persistence via hashed opaque tokens

### EventSource

- Schema/model: `prisma/schema.prisma` — `model EventSource`
- Primary service owner: `src/services/event-ingestion-service.ts`
- Purpose: machine-facing source identity for ingestion keys

### AnalyticsEvent

- Schema/model: `prisma/schema.prisma` — `model AnalyticsEvent`
- Primary service owner: `src/services/event-ingestion-service.ts`
- Purpose: immutable raw event storage for auditability and re-aggregation

### DailyMetricRollup

- Schema/model: `prisma/schema.prisma` — `model DailyMetricRollup`
- Primary service owner: `src/services/aggregation-job-service.ts` for writes and `src/services/metric-query-service.ts` for reads
- Purpose: reporting-friendly daily buckets by date, event family, source, and country

### AggregationJobRun

- Schema/model: `prisma/schema.prisma` — `model AggregationJobRun`
- Primary service owner: `src/services/aggregation-job-service.ts`
- Purpose: durable queue and status history for rollup processing

### MetricView

- Schema/model: `prisma/schema.prisma` — `model MetricView`
- Primary service owner: `src/services/metric-view-service.ts`
- Purpose: user-owned saved filter presets for recurring reporting questions

### AuditLog

- Schema/model: `prisma/schema.prisma` — `model AuditLog`
- Primary service owner: `src/repositories/audit-log-repository.ts`, called from `src/services/auth-service.ts`, `src/services/event-ingestion-service.ts`, `src/services/aggregation-job-service.ts`, and `src/services/user-service.ts`
- Purpose: append-only operational trace for auth, ingestion, and admin actions

**Correction (diagram):** the ER diagram above leaves out a second `User` to `AggregationJobRun` link. Jobs have both `createdBy` and an optional `updatedBy` (`prisma/schema.prisma:129-130`), and `updatedById` is what the processor writes on every state change (`src/services/aggregation-job-service.ts:91`, `:154`, `:185`).

## Constraints and indexes, and which code relies on them

All line numbers are in `prisma/schema.prisma`.

| Model | Constraint or index | Line | Code that relies on it |
| --- | --- | --- | --- |
| `User` | `email @unique` | 50 | Login looks up by email with `findFirst` plus `isActive: true` (`src/repositories/user-repository.ts:18-24`). |
| `Session` | `tokenHash @unique` | 65 | `findUnique({ where: { tokenHash } })` on every authenticated request (`src/repositories/session-repository.ts:31-40`). |
| `Session` | `@@index([userId, expiresAt])` | 71 | No current query filters on it. It would support "delete all sessions for a user", which finding A2 needs. |
| `EventSource` | `name @unique`, `ingestionKey @unique` | 76-77 | Ingestion uses `findFirst({ ingestionKey, status: "ACTIVE" })` (`src/repositories/event-source-repository.ts:18-28`). |
| `AnalyticsEvent` | `@@index([occurredAt, eventName])` | 97 | The daily summary SQL filters on `occurredAt` (`src/repositories/analytics-event-repository.ts:97-98`); recent events order by `occurredAt desc` (`:50-54`). |
| `AnalyticsEvent` | `@@index([sourceId, occurredAt])` | 98 | No current query filters by source first. |
| `DailyMetricRollup` | `@@unique([bucketDate, eventName, sourceId, country])` | 113 | Makes duplicate rollup rows impossible. Two processors writing the same date at the same time collide here (see [Request lifecycle](request-lifecycle.md#aggregation-jobs-claiming-races-and-recovery)). |
| `DailyMetricRollup` | `@@index([bucketDate, eventName])` | 114 | `findRollupsByFilter()` range-filters `bucketDate` (`src/repositories/daily-metric-rollup-repository.ts:58-95`); `deleteMany({ bucketDate })` (`:43-47`). |
| `AggregationJobRun` | `@@index([status, queuedAt])` | 132 | `findNextQueuedAggregationJob()`: `status = QUEUED ORDER BY queuedAt ASC` (`src/repositories/aggregation-job-repository.ts:50-59`). |
| `AggregationJobRun` | `@@index([targetDate, status])` | 133 | Nothing uses it today. The duplicate-job check loads every job and filters in JavaScript (`src/services/aggregation-job-service.ts:32-37`). |
| `MetricView` | `@@index([ownerUserId, visibility])` | 146 | The non-admin `OR` filter (`src/repositories/metric-view-repository.ts:51-54`). |
| `AuditLog` | `@@index([entityType, entityId])`, `@@index([occurredAt])` | 159-160 | Nothing reads audit logs yet; there is no audit API. |

## Invariants the schema does not enforce

These rules live only in service code, so a second writer (a script, a manual SQL fix, a new route) can break them.

| Invariant | Enforced where | What the schema would need |
| --- | --- | --- |
| At most one QUEUED or RUNNING job per `targetDate` | `src/services/aggregation-job-service.ts:33-45`, outside any transaction | A partial unique index, for example `CREATE UNIQUE INDEX ... ON "AggregationJobRun" ("targetDate") WHERE status IN ('QUEUED','RUNNING')`. Prisma schema cannot express partial indexes, so it would need a SQL migration. |
| `targetDate` is midnight UTC | `startOfUtcDay()` before insert (`src/services/aggregation-job-service.ts:31`) | Nothing. The seed inserts a non-midnight `targetDate` (`prisma/seed.ts:246`). The duplicate check still works because it normalizes both sides (`:35`). |
| Job status moves only `QUEUED -> RUNNING -> SUCCEEDED/FAILED` | `assertAggregationJobTransition()` (`src/services/aggregation-job-state.ts:13-37`) plus `status: "QUEUED"` in the claim `WHERE` (`src/services/aggregation-job-service.ts:84-87`) | The terminal updates write by `id` only (`src/repositories/aggregation-job-repository.ts:72-77`), so the database does not check the previous state. |
| At least one active admin | `src/services/user-service.ts:38-48`; can be raced (auth finding A5) | A trigger or a serializable transaction. |
| Saved view `filters` has `startDate`, `endDate`, and three arrays | `metricViewCreateSchema` (`src/lib/validation/metric-schemas.ts:21-28`) | Nothing; `filters` is `Json` (`prisma/schema.prisma:140`). |

**Schema-versus-seed drift (by reading).** The seed writes saved views whose `filters` are `{ dateRangeDays, eventNames, countries }` (`prisma/seed.ts:155-159`, `:166-169`). The UI reads `view.filters.startDate` and `view.filters.endDate` (`src/components/dashboard/metric-views-panel.tsx:93`), so both seeded views render the text "undefined to undefined". Views created through the API have the expected shape.

## Delete behaviour

| Relation | `onDelete` | Line | Consequence |
| --- | --- | --- | --- |
| `Session.user` | `Cascade` | 69 | Deleting a user logs them out everywhere. |
| `AnalyticsEvent.source`, `DailyMetricRollup.source` | `Restrict` | 95, 111 | A source with history cannot be deleted; disable it instead (`status: DISABLED`). |
| `AggregationJobRun.createdBy` | `Restrict` | 129 | A user who ever queued a job cannot be deleted. There is no user-delete code today. |
| `AggregationJobRun.updatedBy` | `SetNull` | 130 | |
| `MetricView.owner` | `Cascade` | 144 | Deleting a user deletes their saved views, including shared ones others may rely on. |
| `AuditLog.actorUser` | `SetNull` | 157 | Audit rows survive user deletion but lose the actor. |

## Money and counting types

- `revenueAmount` and `totalRevenue` are `Decimal(12, 2)` (`prisma/schema.prisma:92`, `:109`). Ingestion rounds with `toFixed(2)` before storing (`src/repositories/analytics-event-repository.ts:40-43`). The API converts sums back to a JavaScript `number` at the edge (`src/services/metric-query-service.ts:55`, `:98`).
- `totalUniqueActors` counts distinct `COALESCE(userExternalId, id)` per bucket (`src/repositories/analytics-event-repository.ts:94`). An event without `userExternalId` counts as its own actor. The overview then **adds** bucket counts (`src/services/metric-query-service.ts:32`), which over-counts a person seen on two days or in two countries. The field is honestly named `bucketedUniqueActors`, and the UI label says "Bucketed unique actors" (`src/components/dashboard/dashboard-overview.tsx:38`).
- `bucketDate` is a full `DateTime`, not `@db.Date` (`prisma/schema.prisma:103`). The processor always writes midnight UTC (`src/services/aggregation-job-service.ts:125`, `:136`).

## Exercises

1. Which index serves "give me the next job"? Answer: `@@index([status, queuedAt])` at line 132, used by `src/repositories/aggregation-job-repository.ts:50-59`.
2. Why can't you delete `admin@example.com` after they queue one job? Answer: `onDelete: Restrict` on `createdBy` (line 129).
3. What stops two rollup rows for the same day, event, source and country? Answer: the compound unique at line 113.
4. What stops two QUEUED jobs for the same date? Answer: only a JavaScript check outside a transaction, which can be raced. Nothing in the schema.
