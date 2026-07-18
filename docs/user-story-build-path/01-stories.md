## Story 1: Make Recent Events Easier to Scan
**Difficulty:** Easy
**Estimated Time:** 1 hour
**Skills You'll Practice:** React rendering, table UI, domain vocabulary
**The Story:** As an analyst, I want revenue-bearing events to be visually distinguishable so that I can spot monetization activity faster.
**Acceptance Criteria:**
- [ ] Recent events table shows a revenue indicator when `revenueAmount` is present.
- [ ] Non-revenue events still render cleanly.
- [ ] No backend or hook changes are required because `revenueAmount` is already selected and typed.
**Files You'll Likely Touch:**
- `src/components/dashboard/recent-events-panel.tsx`: renders the recent events table [src/components/dashboard/recent-events-panel.tsx:15-55].
- `src/hooks/use-recent-events.ts`: confirms `revenueAmount` already exists in the client type [src/hooks/use-recent-events.ts:6-17].
**High-Level Implementation Plan:**
1. In `src/hooks/use-recent-events.ts`, confirm the `RecentEvent` type includes `revenueAmount`.
2. In `src/components/dashboard/recent-events-panel.tsx`, add a column or inline badge near the event name.
3. Render the amount only when `event.revenueAmount` is not null or undefined.
4. Keep the table stable for all rows.
**Tips:**
- The repository already selects `revenueAmount` for recent events [src/repositories/analytics-event-repository.ts:49-69].
- The component already slices dates for display; follow that simple formatting style [src/components/dashboard/recent-events-panel.tsx:44-46].
- Do not fetch raw metadata; the current table intentionally shows a bounded useful subset [src/components/dashboard/recent-events-panel.tsx:26-52].
**What Could Go Wrong:**
- Decimal values may arrive serialized differently than plain numbers; inspect the rendered payload before formatting aggressively.
- Adding a column can make the table cramped on small screens.
**Stretch Goal:** Format revenue with `Intl.NumberFormat`, matching the dashboard revenue card style [src/components/dashboard/dashboard-overview.tsx:41-48].
**Connects To:** Story 4, because both improve existing dashboard data without changing the backend.

## Story 2: Improve Job Status Readability
**Difficulty:** Easy
**Estimated Time:** 1 hour
**Skills You'll Practice:** Conditional rendering, enum display, operator UX
**The Story:** As an operator, I want job statuses to be visually distinct so that I can read the job history quickly.
**Acceptance Criteria:**
- [ ] `QUEUED`, `RUNNING`, `SUCCEEDED`, and `FAILED` display with distinct visual treatment.
- [ ] The job table still displays target date, creator, and error text.
- [ ] No API changes are required.
**Files You'll Likely Touch:**
- `src/components/dashboard/jobs-panel.tsx`: renders status values in the job table [src/components/dashboard/jobs-panel.tsx:75-100].
- `src/hooks/use-jobs.ts`: confirms allowed job statuses in the type [src/hooks/use-jobs.ts:6-18].
**High-Level Implementation Plan:**
1. Add a local helper in `jobs-panel.tsx` that maps status to a class name or label style.
2. Replace the plain `{job.status}` cell with a styled status badge.
3. Verify all four statuses are handled.
**Tips:**
- The job status union already lists all possible statuses [src/hooks/use-jobs.ts:6-18].
- The Prisma enum also confirms the backend states [prisma/schema.prisma:17-22].
- Keep the status text unchanged so it still matches database state.
**What Could Go Wrong:**
- A helper without exhaustive handling can silently render a future status poorly.
- Overly bright styling can make the operations table harder to scan.
**Stretch Goal:** Add a small "No jobs yet" empty state if `jobsQuery.data` is an empty array.
**Connects To:** Story 6, because job readability prepares you to add more job controls.

## Story 3: Clarify Saved View Filter Text
**Difficulty:** Easy
**Estimated Time:** 1 hour
**Skills You'll Practice:** UI text, conditional rendering, saved-view domain
**The Story:** As a dashboard user, I want saved metric views to summarize filters clearly so that I know what each preset represents.
**Acceptance Criteria:**
- [ ] Saved view cards show event filters, country filters, and date range when present.
- [ ] Empty event and country filters use human-readable fallback text.
- [ ] Creation behavior stays unchanged.
**Files You'll Likely Touch:**
- `src/components/dashboard/metric-views-panel.tsx`: renders saved view cards and filter summary [src/components/dashboard/metric-views-panel.tsx:72-96].
- `src/hooks/use-metric-views.ts`: confirms saved view filter fields [src/hooks/use-metric-views.ts:7-23].
**High-Level Implementation Plan:**
1. Inspect `MetricView.filters` in `use-metric-views.ts`.
2. In `metric-views-panel.tsx`, extract the filter summary into small inline rendering logic.
3. Add country fallback text similar to the existing event fallback.
4. Keep the create form unchanged.
**Tips:**
- The component already uses `buildDefaultMetricFilter` during creation [src/components/dashboard/metric-views-panel.tsx:49-58].
- Existing display has a likely encoding issue around the separator character; keep new text ASCII [src/components/dashboard/metric-views-panel.tsx:81-94].
- The backend stores filters as JSON [prisma/schema.prisma:136-147].
**What Could Go Wrong:**
- Accessing a missing array without a fallback can crash if older saved views have different JSON.
- Long filter lists can overflow a card.
**Stretch Goal:** Show source ids only when `sourceIds.length > 0`.
**Connects To:** Story 5, because saved view clarity leads naturally to using available sources.

## Story 4: Add Available Sources to the Overview
**Difficulty:** Medium
**Estimated Time:** 2 hours
**Skills You'll Practice:** Reading API data, component composition, UI layout
**The Story:** As an analyst, I want to see which event sources are available on the overview page so that I can interpret rollup data in context.
**Acceptance Criteria:**
- [ ] Overview page displays available source names and statuses.
- [ ] Data comes from the existing metric overview response.
- [ ] Loading and error states continue to work.
- [ ] No backend changes are required.
**Files You'll Likely Touch:**
- `src/components/dashboard/dashboard-overview.tsx`: renders overview data and can display `availableSources` [src/components/dashboard/dashboard-overview.tsx:15-103].
- `src/hooks/use-dashboard-metrics.ts`: already types `availableSources` in `MetricOverviewResponse` [src/hooks/use-dashboard-metrics.ts:11-20].
- `src/services/metric-query-service.ts`: confirms sources are included in the response [src/services/metric-query-service.ts:23-67].
**High-Level Implementation Plan:**
1. In `DashboardOverview`, destructure `availableSources` from `overviewQuery.data`.
2. Add a compact section below the KPI cards or beside top events.
3. Render each source name and status.
4. Keep the component's existing loading and error guards.
**Tips:**
- `getMetricOverview` fetches rollups and sources in parallel [src/services/metric-query-service.ts:23-27].
- Source status comes from `EventSourceStatus` in Prisma [prisma/schema.prisma:29-32].
- Follow existing panel styles such as `panel-card` and `panel-eyebrow` [src/app/globals.css:25-39].
**What Could Go Wrong:**
- Rendering `overviewQuery.data.availableSources` before the loading guard can throw.
- A large source list could crowd the overview.
**Stretch Goal:** Show a count of active versus disabled sources.
**Connects To:** Story 5, because source awareness can feed saved view filters.

## Story 5: Add a Default Country Filter Preview
**Difficulty:** Medium
**Estimated Time:** 2 hours
**Skills You'll Practice:** Derived UI state, filter display, saved-view ergonomics
**The Story:** As an analyst creating a saved metric view, I want to preview the default date and filter window so that I understand what will be saved.
**Acceptance Criteria:**
- [ ] Create panel shows the default start date and end date before saving.
- [ ] Preview indicates that event, country, and source filters are currently empty.
- [ ] The created saved view still uses `buildDefaultMetricFilter`.
**Files You'll Likely Touch:**
- `src/components/dashboard/metric-views-panel.tsx`: owns create form and calls `buildDefaultMetricFilter` [src/components/dashboard/metric-views-panel.tsx:17-63].
- `src/lib/utils/metric-filter.ts`: defines the default filter [src/lib/utils/metric-filter.ts:31-41].
- `src/hooks/use-metric-views.ts`: sends filters when creating a view [src/hooks/use-metric-views.ts:32-52].
**High-Level Implementation Plan:**
1. In `metric-views-panel.tsx`, call `buildDefaultMetricFilter` once inside the component.
2. Use that value for both preview display and the mutation payload.
3. Render start/end dates and empty-filter labels under the form controls.
4. Ensure the preview updates if you choose to rebuild defaults on render.
**Tips:**
- `buildDefaultMetricFilter` uses the current date and seven days back [src/lib/utils/metric-filter.ts:31-41].
- Avoid creating different default objects for preview and submit in the same render.
- The create mutation already falls back to defaults if filters are omitted [src/hooks/use-metric-views.ts:36-47].
**What Could Go Wrong:**
- Calling the default builder in multiple places can produce slightly different dates around midnight.
- Preview text can make the create card too tall.
**Stretch Goal:** Add a reset button that restores the preview filter to the current default.
**Connects To:** Story 8, because saved-view improvements prepare you for full-stack saved-view changes.

## Story 6: Add a Manual Job Refresh Button
**Difficulty:** Medium
**Estimated Time:** 3 hours
**Skills You'll Practice:** React Query refetching, UI state, operations workflows
**The Story:** As an operator, I want a refresh button for aggregation job history so that I can check job status without reloading the page.
**Acceptance Criteria:**
- [ ] Jobs page includes a refresh control.
- [ ] Clicking it refetches `aggregation-jobs`.
- [ ] The button has disabled or pending feedback while refetching.
- [ ] No new backend endpoint is required.
**Files You'll Likely Touch:**
- `src/components/dashboard/jobs-panel.tsx`: add the refresh control near the History header [src/components/dashboard/jobs-panel.tsx:68-100].
- `src/hooks/use-jobs.ts`: `useAggregationJobs` exposes query state and refetch behavior through React Query [src/hooks/use-jobs.ts:20-24].
- `src/components/providers/query-provider.tsx`: confirms default query behavior [src/components/providers/query-provider.tsx:15-24].
**High-Level Implementation Plan:**
1. In `JobsPanel`, use `jobsQuery.refetch` from `useAggregationJobs`.
2. Add a button in the History panel header.
3. Disable the button when `jobsQuery.isFetching`.
4. Keep enqueue and process behavior unchanged.
**Tips:**
- `refetchOnWindowFocus` is disabled globally, so manual refresh is useful [src/components/providers/query-provider.tsx:19-22].
- Do not invalidate unrelated metric queries for a simple job-history refresh.
- Keep operator controls near job history, not hidden inside the date form.
**What Could Go Wrong:**
- Using a mutation for refresh would add unnecessary complexity.
- Confusing `isLoading` and `isFetching` can hide refresh feedback after initial load.
**Stretch Goal:** Show "Last checked" time after a successful refetch.
**Connects To:** Story 7, because both add operational visibility.

## Story 7: Add an Audit Activity API and Panel
**Difficulty:** Medium
**Estimated Time:** 4 hours
**Skills You'll Practice:** New API endpoint, repository query, React Query hook, panel UI
**The Story:** As an admin, I want to see recent audit activity so that I can understand who changed roles, queued jobs, and triggered important actions.
**Acceptance Criteria:**
- [ ] Add a protected endpoint that returns recent audit logs.
- [ ] Endpoint requires an appropriate admin-level permission.
- [ ] Add a hook that fetches audit activity.
- [ ] Add a dashboard panel visible to admins.
**Files You'll Likely Touch:**
- `src/repositories/audit-log-repository.ts`: add a recent-audit query next to `createAuditLog` [src/repositories/audit-log-repository.ts:19-48].
- `src/app/api/users/route.ts`: use as a route guard pattern for admin-only data [src/app/api/users/route.ts:9-29].
- `src/hooks/use-users.ts`: use as a mutation/query hook style reference [src/hooks/use-users.ts:15-35].
- `src/components/dashboard/user-admin-panel.tsx`: nearby admin-only dashboard surface [src/components/dashboard/user-admin-panel.tsx:16-59].
- `src/app/dashboard/page.tsx`: currently renders admin panel only for admins [src/app/dashboard/page.tsx:21-22].
**High-Level Implementation Plan:**
1. Add `listRecentAuditLogs` to `audit-log-repository.ts`.
2. Add a service if you need shaping logic; otherwise keep route thin and repository focused.
3. Create a route under `src/app/api/audit/recent/route.ts` using `withRouteGuard`.
4. Add `useRecentAuditLogs` under `src/hooks`.
5. Add an admin-only panel to the dashboard page.
**Tips:**
- Audit actions are enumerated in Prisma [prisma/schema.prisma:34-45].
- Use `jsonSuccess` for response shape [src/lib/http/api-response.ts:3-10].
- Follow the `GET /api/users` permission style for admin-only access [src/app/api/users/route.ts:9-15].
**What Could Go Wrong:**
- Exposing audit logs to non-admin users can reveal sensitive operational details.
- Selecting too much JSON detail can clutter the UI.
**Stretch Goal:** Add a filter for action type.
**Connects To:** Story 9, because audit visibility supports event-source administration.

## Story 8: Add a Saved View Delete Feature
**Difficulty:** Hard
**Estimated Time:** 6 hours
**Skills You'll Practice:** Full-stack mutation, ownership, API design, cache invalidation, tests
**The Story:** As a user, I want to delete saved metric views I own so that my reporting library stays clean.
**Acceptance Criteria:**
- [ ] Add a protected delete endpoint for metric views.
- [ ] Non-admin users can delete only their own views.
- [ ] Admin users can delete any view.
- [ ] UI shows a delete action for each visible saved view.
- [ ] `metric-views` query invalidates after deletion.
- [ ] Add a test for non-owner delete rejection or repository scoping.
**Files You'll Likely Touch:**
- `prisma/schema.prisma`: confirms metric view owner and visibility fields [prisma/schema.prisma:136-147].
- `src/repositories/metric-view-repository.ts`: add find/delete logic with owner rules [src/repositories/metric-view-repository.ts:20-69].
- `src/services/metric-view-service.ts`: enforce session-derived ownership and audit behavior [src/services/metric-view-service.ts:23-63].
- `src/app/api/metric-views/route.ts`: existing list/create route pattern [src/app/api/metric-views/route.ts:9-26].
- `src/hooks/use-metric-views.ts`: add delete mutation and invalidation [src/hooks/use-metric-views.ts:25-52].
- `src/components/dashboard/metric-views-panel.tsx`: add delete button to saved view cards [src/components/dashboard/metric-views-panel.tsx:72-96].
- `src/repositories/metric-view-repository.test.ts`: existing privacy test style [src/repositories/metric-view-repository.test.ts:24-43].
**High-Level Implementation Plan:**
1. Add repository helpers to fetch a metric view by id and delete it.
2. Add service logic that permits admin deletes or owner deletes.
3. Add an API route for deletion, likely using a query param or nested route.
4. Add a delete mutation in `use-metric-views.ts`.
5. Render a delete control in `MetricViewsPanel`.
6. Invalidate `["metric-views"]` after success.
7. Add a focused test for ownership rejection.
**Tips:**
- Ownership must come from `session.userId`, not the client [src/services/metric-view-service.ts:37-45].
- Existing list logic distinguishes admins from non-admins [src/repositories/metric-view-repository.ts:46-56].
- Audit logs already support `METRIC_VIEW_CREATED`, but the enum has no delete action yet [prisma/schema.prisma:34-45].
**What Could Go Wrong:**
- Deleting by id alone can let one user delete another user's private view.
- Forgetting cache invalidation leaves deleted cards visible until reload.
- Adding an audit action requires schema and generated client updates.
**Stretch Goal:** Add `METRIC_VIEW_DELETED` to audit logging with a migration path.
**Connects To:** Story 10, because ownership and audit decisions become architectural.

## Story 9: Add Event Source Administration
**Difficulty:** Hard
**Estimated Time:** 8 hours
**Skills You'll Practice:** Full-stack feature, Prisma model usage, protected admin UI, validation
**The Story:** As an admin, I want to disable or enable event sources so that I can stop bad pipelines from writing new events.
**Acceptance Criteria:**
- [ ] Admins can list event sources with name, status, and created date.
- [ ] Admins can change a source status between `ACTIVE` and `DISABLED`.
- [ ] Disabled sources are rejected by ingestion.
- [ ] Non-admin users cannot change source status.
- [ ] Add tests around permission or repository update behavior.
**Files You'll Likely Touch:**
- `prisma/schema.prisma`: `EventSource` model and `EventSourceStatus` enum [prisma/schema.prisma:29-32] [prisma/schema.prisma:74-82].
- `src/repositories/event-source-repository.ts`: currently lists sources and resolves active keys [src/repositories/event-source-repository.ts:18-40].
- `src/services/event-ingestion-service.ts`: already rejects unknown or disabled source keys via active lookup [src/services/event-ingestion-service.ts:27-31].
- `src/lib/validation/user-schemas.ts` or new validation file: use as Zod style reference [src/lib/validation/user-schemas.ts:13-16].
- `src/app/api/users/route.ts`: admin guarded route pattern [src/app/api/users/route.ts:9-29].
- `src/hooks/use-users.ts`: query/mutation hook pattern [src/hooks/use-users.ts:15-35].
- `src/components/dashboard/user-admin-panel.tsx`: admin panel pattern [src/components/dashboard/user-admin-panel.tsx:16-59].
- `src/app/dashboard/page.tsx`: admin-only rendering pattern [src/app/dashboard/page.tsx:21-22].
**High-Level Implementation Plan:**
1. Add repository functions to list all event sources and update status.
2. Add service logic to update status and write an audit log if you add/choose an audit action.
3. Add validation for `{ sourceId, status }`.
4. Add guarded API route requiring admin-level permission.
5. Add hooks for source list and status update.
6. Add an admin-only source panel.
7. Test that non-admin access is rejected or that repository update shape is correct.
**Tips:**
- `findActiveEventSourceByKey` already ensures disabled sources cannot ingest [src/repositories/event-source-repository.ts:18-28].
- Permission mapping currently has no dedicated `manage_sources`; decide whether to reuse `manage_users` temporarily or add a new permission [src/types/auth.ts:5-14] [src/lib/auth/permissions.ts:13-25].
- Source status is part of the overview response today [src/services/metric-query-service.ts:23-67].
**What Could Go Wrong:**
- Adding a permission in TypeScript but not `rolePermissions` breaks authorization consistency.
- Disabling a source should not delete historical events or rollups.
- Updating source status without audit evidence can make incidents harder to explain.
**Stretch Goal:** Show disabled source warnings on the overview page.
**Connects To:** Story 10, because source administration creates pressure for better cache and permission design.

## Story 10: Design a Cached Metrics Summary Layer
**Difficulty:** Expert
**Estimated Time:** 12 hours
**Skills You'll Practice:** Architecture design, caching, invalidation, performance analysis, tests
**The Story:** As an admin, I want dashboard metric summaries to stay fast as data grows so that the overview remains reliable during high-volume reporting periods.
**Acceptance Criteria:**
- [ ] Propose and implement a cache strategy for metric overview and trends.
- [ ] Cache keys include filter inputs that affect results.
- [ ] Processing an aggregation job invalidates or refreshes relevant cached summaries.
- [ ] Security and permissions remain enforced by existing guarded routes.
- [ ] Add tests for cache key behavior or invalidation.
- [ ] Document the design tradeoff in a new repo doc or code comment near the cache.
**Files You'll Likely Touch:**
- `src/services/metric-query-service.ts`: computes metric overview and trends [src/services/metric-query-service.ts:23-100].
- `src/repositories/daily-metric-rollup-repository.ts`: rollup query source [src/repositories/daily-metric-rollup-repository.ts:58-95].
- `src/services/aggregation-job-service.ts`: job processing changes rollup data [src/services/aggregation-job-service.ts:128-174].
- `src/hooks/use-dashboard-metrics.ts`: client cache keys already include filter search strings [src/hooks/use-dashboard-metrics.ts:24-40].
- `src/hooks/use-jobs.ts`: processing invalidates metric query keys client-side [src/hooks/use-jobs.ts:54-58].
- `src/lib/utils/metric-filter.ts`: client filter serialization reference [src/lib/utils/metric-filter.ts:11-29].
- `src/lib/validation/metric-schemas.ts`: server filter shape [src/lib/validation/metric-schemas.ts:13-42].
- `src/app/api/metrics/overview/route.ts`: route must remain guarded [src/app/api/metrics/overview/route.ts:6-14].
- `src/app/api/metrics/trends/route.ts`: route must remain guarded [src/app/api/metrics/trends/route.ts:6-14].
**High-Level Implementation Plan:**
1. Decide cache location: in-memory process cache, database-backed cache, or external cache. Write down tradeoffs.
2. Create a stable server-side cache key from `startDate`, `endDate`, `eventNames`, `countries`, and `sourceIds`.
3. Wrap `getMetricOverview` and `getMetricTrends` with cache read/write behavior.
4. Invalidate cache after successful rollup replacement in `processNextQueuedAggregationJob`.
5. Keep API routes unchanged from the caller's perspective.
6. Add tests around key generation and invalidation.
7. Document limitations, especially multi-process behavior if using in-memory cache.
**Tips:**
- Client React Query caching already exists; this story is about server-side computation/database pressure [src/components/providers/query-provider.tsx:15-24].
- The backend reads rollups, not raw events, so cache invalidation can happen when rollups change [src/services/aggregation-job-service.ts:131-172].
- Be careful with date serialization because client filters are strings and service filters are `Date` objects [src/lib/utils/metric-filter.ts:3-9] [src/lib/validation/metric-schemas.ts:13-19].
- Do not bypass `withRouteGuard`; cached data still belongs behind permissions [src/lib/http/route-guards.ts:35-45].
**What Could Go Wrong:**
- In-memory cache can be wrong across multiple server instances.
- Cache keys that ignore filters can leak or mix different dashboard answers.
- Invalidating only client queries but not server cache can keep stale totals alive.
**Stretch Goal:** Add a lightweight cache diagnostic panel for admins showing cache hits and invalidations.
**Connects To:** This is the capstone: it uses everything from UI hooks, API contracts, service ownership, database rollups, performance, and security.

