# Testing Rationale

`src/app/api/users/route.test.ts` — `rejects a viewer session with 403`
- This matters because admin endpoints are the highest-risk RBAC boundary in the app.
- It guards against the production bug where UI navigation hides `/api/users` but the route still answers to low-privilege roles.
- A fuller suite would also cover unauthenticated requests, admin success, and role-update side effects in `src/services/user-service.ts`.

`src/lib/validation/event-schemas.test.ts` — `rejects a negative revenue payload`
- This matters because malformed analytics data rarely fails immediately; it usually breaks later inside rollups or reporting.
- It guards against bad payloads slipping through `eventIngestionSchema` and poisoning downstream jobs.
- A fuller suite would add boundary cases for overlong event names, malformed countries, and metadata value types.

`src/services/aggregation-job-state.test.ts` — `rejects moving a succeeded job back to running`
- This matters because async workflows become unreliable when terminal states can be re-entered casually.
- It guards against accidental reprocessing or status corruption in `processNextQueuedAggregationJob()`.
- A fuller suite would assert every allowed transition and verify the service uses the transition guard on both success and failure paths.

`src/repositories/metric-view-repository.test.ts` — `scopes non-admin queries to the owner or shared views`
- This matters because private saved views are still sensitive data even in a single-tenant product.
- It guards against the subtle leak where an analyst query omits `ownerUserId` and returns another user's private preset.
- A fuller suite would run against a real test database, cover admin behavior, and verify `createSavedMetricView()` always derives ownership from the session.
