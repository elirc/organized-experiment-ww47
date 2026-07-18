## Tier 1 Junior Missions

### Mission 1: The App's Heartbeat
**Tier:** Junior
**Time Estimate:** 25 minutes
**Goal:** Trace how the app starts, redirects, and protects the dashboard.
**The Concept:** An App Router app is like the dashboard's front desk: the root layout opens the building, the home page sends people to the right door, and the dashboard layout checks credentials before showing the control room [src/app/layout.tsx:22-37] [src/app/page.tsx:4-8] [src/app/dashboard/layout.tsx:4-12].
**Design Intent Before You Read the Code:** `layout.tsx` owns global providers, `page.tsx` owns the first redirect, and `dashboard/layout.tsx` owns dashboard session resolution. If this is wrong, users either cannot enter or can enter without a valid session.
**Find It In The Code:** Open `src/app/layout.tsx:22-37`, `src/app/page.tsx:4-8`, and `src/app/dashboard/layout.tsx:4-12`.

```tsx
// src/app/layout.tsx:22-37
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} ${plexMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-[var(--surface)] text-[var(--ink)]">
        <QueryProvider>{children}</QueryProvider> // Enables client hooks below the server root.
      </body>
    </html>
  );
}

// src/app/page.tsx:4-8
export default async function Home() {
  const session = await getPageSession(); // Reads the session cookie server-side.
  redirect(session ? "/dashboard" : "/login"); // Sends traffic to app or login.
}

// src/app/dashboard/layout.tsx:4-12
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePageSession(); // Redirects if no valid session exists.
  return <DashboardShell session={session}>{children}</DashboardShell>; // Passes trusted session to UI chrome.
}
```

**The Aha Moment:** The first protected boundary is a server layout, not a button or a client-side check.
**Socratic Checkpoint:** Why is `QueryProvider` in the root? What happens before `/dashboard` renders? Why does `Home` use `redirect`? Which code passes the session into navigation? What would break if `requirePageSession` moved into a client component?
**How to self-grade:** Strong answers cite global provider wiring [src/app/layout.tsx:32-33], session redirect logic [src/app/page.tsx:4-8], dashboard guard [src/app/dashboard/layout.tsx:9-11], and server auth helpers [src/lib/auth/session.ts:72-89].
**Connects To:** Mission 2 because you need folder ownership next; Mission 8 because navigation depends on the session passed here.

### Mission 2: The Folder Mental Map
**Tier:** Junior
**Time Estimate:** 35 minutes
**Goal:** Learn which folder owns which kind of work.
**The Concept:** Think of the app like a reporting factory: `app` is the loading dock and showroom, `components` are workstations, `hooks` are data runners, `services` are supervisors, `repositories` are database clerks, and `prisma` is the warehouse blueprint [src/app/dashboard/page.tsx:5-25] [src/hooks/use-jobs.ts:20-59] [src/services/aggregation-job-service.ts:27-208] [prisma/schema.prisma:47-161].
**Design Intent Before You Read the Code:** Files should have narrow ownership. A component should not write Prisma rows; a repository should not parse HTTP query strings.
**Find It In The Code:** Open `src/app/api/users/route.ts:9-29`, `src/services/user-service.ts:22-67`, and `src/repositories/user-repository.ts:18-71`.

```ts
// src/app/api/users/route.ts:17-29
export const PATCH = withRouteGuard(
  { permission: "manage_users" }, // Route owns HTTP access control.
  async ({ request, session }) => {
    const payload = updateUserRoleSchema.parse(await request.json()); // Route owns input parsing.
    const user = await updateDashboardUserRole({
      actorUserId: session.userId, // Route passes trusted actor context.
      userId: payload.userId,
      role: payload.role,
    });
    return jsonSuccess(user); // Route owns HTTP response shape.
  },
);

// src/services/user-service.ts:31-67
return prisma.$transaction(async (tx) => {
  const user = await findUserById(input.userId, tx); // Service coordinates repositories.
  if (user.role === "ADMIN" && input.role !== "ADMIN") { /* protect final admin */ }
  const updatedUser = await updateUserRole(input.userId, input.role, tx);
  await createAuditLog({ action: "USER_ROLE_UPDATED", entityType: "User", detail: { role: input.role } }, tx);
  return updatedUser;
});
```

**The Aha Moment:** The route says "what HTTP request happened"; the service says "what business action is allowed."
**Socratic Checkpoint:** Which folder owns pages? Which owns reusable UI? Which owns database calls? Why should repositories accept a transaction client? Where is the last-admin invariant enforced?
**How to self-grade:** Strong answers cite the route adapter [src/app/api/users/route.ts:17-29], service invariant [src/services/user-service.ts:38-49], repository queries [src/repositories/user-repository.ts:18-71], and `DbClient` type [src/types/db.ts:1-3].
**Connects To:** Mission 5 because routes use this layering; Mission 14 because full-stack tracing requires folder ownership.

### Mission 3: TypeScript Is a Contract
**Tier:** Junior
**Time Estimate:** 30 minutes
**Goal:** Understand how roles, permissions, sessions, and API envelopes become contracts.
**The Concept:** TypeScript is the label printer in the analytics warehouse. If a package says `Permission`, the receiving code knows what operations are valid [src/types/auth.ts:1-23].
**Design Intent Before You Read the Code:** Shared types should prevent misspelled roles, invalid permissions, and unexpected API response shapes.
**Find It In The Code:** Open `src/types/auth.ts:1-23` and `src/lib/http/client.ts:1-33`.

```ts
// src/types/auth.ts:1-14
export const userRoles = ["ADMIN", "ANALYST", "INGESTOR", "VIEWER"] as const; // Source list.
export type UserRole = (typeof userRoles)[number]; // Derived union.

export const permissions = ["view_metrics", "view_raw_events", "create_metric_views", "manage_jobs", "manage_users", "ingest_events"] as const;
export type Permission = (typeof permissions)[number]; // Route guards use this type.

// src/lib/http/client.ts:1-13
export type ApiEnvelope<T> =
  | { ok: true; data: T } // Success responses must contain data.
  | { ok: false; error: { code: string; message: string; details?: unknown } }; // Failures must explain themselves.
```

**The Aha Moment:** Types are not decoration; they are shared agreements between files.
**Socratic Checkpoint:** How is `UserRole` derived? Why is `as const` important? What is the success API envelope? What is the failure API envelope? Which session fields are trusted after lookup?
**How to self-grade:** Strong answers cite role and permission derivation [src/types/auth.ts:1-14], session shape [src/types/auth.ts:16-23], and envelope handling [src/lib/http/client.ts:1-33].
**Connects To:** Mission 6 because props are typed contracts; Mission 17 because TypeScript does hidden work.

### Mission 4: Your First React Component
**Tier:** Junior
**Time Estimate:** 30 minutes
**Goal:** Read a simple client component that renders server data.
**The Concept:** A dashboard panel is like a read-only instrument: it receives signals from a hook and displays them clearly [src/components/dashboard/recent-events-panel.tsx:15-55].
**Design Intent Before You Read the Code:** The component should not know SQL, auth, or service details. It should ask a hook for events and render useful columns.
**Find It In The Code:** Open `src/components/dashboard/recent-events-panel.tsx:15-55` and `src/hooks/use-recent-events.ts:19-23`.

```tsx
// src/components/dashboard/recent-events-panel.tsx:15-55
export function RecentEventsPanel() {
  const eventsQuery = useRecentEvents(); // Server state enters through a hook.

  return (
    <section className="panel-card">
      <table>
        <tbody>
          {eventsQuery.data?.map((event) => (
            <tr key={event.id}> // Stable database id keeps React list rendering sane.
              <td>{event.eventName}</td> // Domain signal.
              <td>{event.source.name}</td> // Joined source data from repository select.
              <td>{event.pagePath}</td>
              <td>{event.country}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
```

**The Aha Moment:** Components should reveal domain meaning without owning domain logic.
**Socratic Checkpoint:** Where does the data come from? Which fields are displayed? Why use `event.id` as key? What state is missing? What backend route feeds the hook?
**How to self-grade:** Strong answers cite the component [src/components/dashboard/recent-events-panel.tsx:15-55], hook [src/hooks/use-recent-events.ts:19-23], route [src/app/api/events/recent/route.ts:5-11], and repository select [src/repositories/analytics-event-repository.ts:49-69].
**Connects To:** Mission 7 because next you follow data into the app.

### Mission 5: Your First Node.js Route
**Tier:** Junior
**Time Estimate:** 30 minutes
**Goal:** Read a simple guarded API route.
**The Concept:** A route is the receiving desk for HTTP requests. It checks credentials, validates forms, calls the right supervisor, and returns the standard envelope [src/app/api/metrics/overview/route.ts:6-14].
**Design Intent Before You Read the Code:** Routes should be thin. They should not contain reporting math or raw Prisma calls.
**Find It In The Code:** Open `src/app/api/metrics/overview/route.ts:6-14`, `src/lib/http/route-guards.ts:27-69`, and `src/services/metric-query-service.ts:23-67`.

```ts
// src/app/api/metrics/overview/route.ts:6-14
export const GET = withRouteGuard(
  { permission: "view_metrics" }, // Auth requirement lives beside the route declaration.
  async ({ request }) => {
    const url = new URL(request.url); // HTTP detail stays at route boundary.
    const filter = parseMetricFilterSearchParams(url.searchParams); // Validate and coerce query params.
    const overview = await getMetricOverview(filter); // Business math lives in service.
    return jsonSuccess(overview); // Response shape is standard.
  },
);
```

**The Aha Moment:** A good route is a translator, not the whole system.
**Socratic Checkpoint:** What permission is required? Where are query params parsed? What does the service return? How are errors handled? Why is there no direct Prisma call here?
**How to self-grade:** Strong answers cite route adapter [src/app/api/metrics/overview/route.ts:6-14], guard behavior [src/lib/http/route-guards.ts:35-66], validation [src/lib/validation/metric-schemas.ts:30-42], and service math [src/services/metric-query-service.ts:23-67].
**Connects To:** Mission 12 because you will map the full API contract.

### Mission 6: Props Are a Typed Contract
**Tier:** Junior
**Time Estimate:** 25 minutes
**Goal:** Understand how component props carry trusted data.
**The Concept:** Props are like sealed packets moving through the dashboard. `DashboardShell` receives the session that the server layout already verified [src/app/dashboard/layout.tsx:9-11] [src/components/dashboard/dashboard-shell.tsx:20-31].
**Design Intent Before You Read the Code:** The shell should not re-fetch the current user; it should receive a verified `AppSession` and render role-aware navigation.
**Find It In The Code:** Open `src/components/dashboard/dashboard-shell.tsx:20-31` and `src/types/auth.ts:16-23`.

```tsx
// src/components/dashboard/dashboard-shell.tsx:20-31
export function DashboardShell({
  session,
  children,
}: {
  session: AppSession; // Typed prop: must include user id, email, name, role, expiry.
  children: React.ReactNode; // Layout content from nested dashboard pages.
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const navItems = getNavigationItems(session.role); // Role drives visible navigation.
}
```

**The Aha Moment:** The prop type documents what the shell can trust.
**Socratic Checkpoint:** What fields are in `AppSession`? Who creates the session object? Why does navigation use `session.role`? Why should the client not invent this role? What would a missing `children` prop break?
**How to self-grade:** Strong answers cite `AppSession` [src/types/auth.ts:16-23], session construction [src/lib/auth/session.ts:51-58], layout passing [src/app/dashboard/layout.tsx:9-11], and navigation [src/components/dashboard/dashboard-shell.tsx:27-31].
**Connects To:** Mission 8 because session props drive navigation.

### Mission 7: Following Data Into the App
**Tier:** Junior
**Time Estimate:** 35 minutes
**Goal:** Trace recent events from API to table.
**The Concept:** Raw events are the logbook. The UI does not open the warehouse directly; it asks the hook, which asks the route, which asks the service, which asks the repository [src/hooks/use-recent-events.ts:19-23] [src/app/api/events/recent/route.ts:5-11].
**Design Intent Before You Read the Code:** Keep UI display, HTTP access, service limit, and database select separate.
**Find It In The Code:** Open `src/components/dashboard/recent-events-panel.tsx:38-48`, `src/hooks/use-recent-events.ts:19-23`, `src/services/event-query-service.ts:13-15`, and `src/repositories/analytics-event-repository.ts:49-69`.

```ts
// src/hooks/use-recent-events.ts:19-23
export function useRecentEvents() {
  return useQuery({
    queryKey: ["recent-events"], // Cache name for this event table.
    queryFn: () => fetchJson<RecentEvent[]>("/api/events/recent"), // HTTP boundary.
  });
}

// src/services/event-query-service.ts:13-15
export async function getRecentAnalyticsEvents() {
  return listRecentAnalyticsEvents(25); // Service fixes the safety limit.
}
```

**The Aha Moment:** The UI table is the final stop in a deliberately limited raw-event read path.
**Socratic Checkpoint:** What is the query key? Which route is called? Where is the limit set? Which fields are selected? Why include source name?
**How to self-grade:** Strong answers cite hook [src/hooks/use-recent-events.ts:19-23], guarded route [src/app/api/events/recent/route.ts:5-11], limit [src/services/event-query-service.ts:13-15], and repository select [src/repositories/analytics-event-repository.ts:49-69].
**Connects To:** Mission 14 because full-stack feature tracing uses the same skill.

### Mission 8: Navigation Is the App's Skeleton
**Tier:** Junior
**Time Estimate:** 30 minutes
**Goal:** Understand role-aware navigation and its limits.
**The Concept:** Navigation is the dashboard floor plan. It can hide doors, but locks still belong on the server [src/components/dashboard/dashboard-shell.tsx:58-72] [src/lib/http/route-guards.ts:35-45].
**Design Intent Before You Read the Code:** Navigation should match permissions, but API routes must enforce permissions independently.
**Find It In The Code:** Open `src/lib/auth/permissions.ts:37-60`, `src/components/dashboard/dashboard-shell.tsx:58-72`, and `src/app/dashboard/jobs/page.tsx:4-6`.

```ts
// src/lib/auth/permissions.ts:37-60
export function getNavigationItems(role: UserRole) {
  return [
    { href: "/dashboard", label: "Overview", visible: hasPermission(role, "view_metrics") },
    { href: "/dashboard/events", label: "Raw Events", visible: hasPermission(role, "view_raw_events") },
    { href: "/dashboard/views", label: "Metric Views", visible: hasPermission(role, "create_metric_views") },
    { href: "/dashboard/jobs", label: "Jobs", visible: hasPermission(role, "manage_jobs") },
  ].filter((item) => item.visible); // UI only shows allowed destinations.
}
```

**The Aha Moment:** Navigation is usability; route guards are security.
**Socratic Checkpoint:** Which function builds nav items? Which permission controls Jobs? Which page guard protects `/dashboard/jobs`? Which API guard protects job APIs? Why is hiding a link insufficient?
**How to self-grade:** Strong answers cite navigation mapping [src/lib/auth/permissions.ts:37-60], shell rendering [src/components/dashboard/dashboard-shell.tsx:58-72], page guard [src/app/dashboard/jobs/page.tsx:4-6], and API guard [src/app/api/jobs/aggregation/route.ts:9-30].
**Connects To:** Mission 13 because middleware-style guards enforce the real boundary.

