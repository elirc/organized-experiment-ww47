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
