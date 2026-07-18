"use client";

/**
 * What this file does:
 * Displays a bounded table of recent raw events for operators and analysts.
 * What calls it:
 * src/app/dashboard/events/page.tsx.
 * What it calls:
 * src/hooks/use-recent-events.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Rendering raw metadata blobs before deciding which fields are actually useful to operators.
 */
import { useRecentEvents } from "@/hooks/use-recent-events";

export function RecentEventsPanel() {
  const eventsQuery = useRecentEvents();

  return (
    <section className="panel-card">
      <div className="panel-header">
        <div>
          <p className="panel-eyebrow">Inspect</p>
          <h2 className="panel-title">Recent ingested events</h2>
        </div>
      </div>
      <div className="mt-5 overflow-hidden rounded-[1.5rem] border border-black/8">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--panel-muted)] text-[var(--muted)]">
            <tr>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Page</th>
              <th className="px-4 py-3">Country</th>
              <th className="px-4 py-3">Occurred</th>
            </tr>
          </thead>
          <tbody>
            {eventsQuery.data?.map((event) => (
              <tr key={event.id} className="border-t border-black/6 bg-white/80">
                <td className="px-4 py-3 font-medium">{event.eventName}</td>
                <td className="px-4 py-3">{event.source.name}</td>
                <td className="px-4 py-3 text-[var(--muted)]">{event.pagePath}</td>
                <td className="px-4 py-3">{event.country}</td>
                <td className="px-4 py-3 text-[var(--muted)]">
                  {event.occurredAt.slice(0, 16).replace("T", " ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* SENIOR NOTE: Raw event screens should be for diagnosis, not for bulk export-by-browser, or they become accidental data pipelines. */}
    </section>
  );
}
