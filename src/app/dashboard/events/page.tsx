import { RecentEventsPanel } from "@/components/dashboard/recent-events-panel";
import { requirePageSession } from "@/lib/auth/session";

export default async function EventsPage() {
  await requirePageSession("view_raw_events");

  return (
    <div className="space-y-6">
      <section className="panel-card">
        <p className="panel-eyebrow">Inspection</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight">
          Raw event stream
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-8 text-[var(--muted)]">
          Recent events are visible for diagnosis, but the operational dashboard
          itself reads from rollups so analysis does not depend on scanning the
          full event log.
        </p>
      </section>
      <RecentEventsPanel />
    </div>
  );
}
