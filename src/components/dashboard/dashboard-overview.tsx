"use client";

/**
 * What this file does:
 * Renders overview KPI cards, top-event breakdowns, and daily trend rows.
 * What calls it:
 * src/app/dashboard/page.tsx.
 * What it calls:
 * src/hooks/use-dashboard-metrics.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Putting fetching logic straight in the page and making it hard to reuse or test.
 */
import { useMetricOverview, useMetricTrends } from "@/hooks/use-dashboard-metrics";

export function DashboardOverview() {
  const overviewQuery = useMetricOverview();
  const trendsQuery = useMetricTrends();

  if (overviewQuery.isLoading || trendsQuery.isLoading) {
    return <div className="panel-card">Loading dashboard metrics...</div>;
  }

  if (overviewQuery.error || trendsQuery.error || !overviewQuery.data || !trendsQuery.data) {
    return (
      <div className="panel-card border-red-200 bg-red-50 text-red-700">
        Unable to load dashboard metrics.
      </div>
    );
  }

  const { totals, topEvents } = overviewQuery.data;

  return (
    <div className="space-y-6">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total events" value={totals.totalEvents.toLocaleString()} />
        <MetricCard
          label="Bucketed unique actors"
          value={totals.bucketedUniqueActors.toLocaleString()}
        />
        <MetricCard
          label="Revenue"
          value={new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: "USD",
            maximumFractionDigits: 0,
          }).format(totals.totalRevenue)}
        />
        <MetricCard label="Rollup rows matched" value={totals.rowsMatched.toLocaleString()} />
      </section>
      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="panel-card">
          <div className="panel-header">
            <div>
              <p className="panel-eyebrow">Trend</p>
              <h2 className="panel-title">Daily throughput</h2>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            {trendsQuery.data.map((trend) => (
              <div
                key={trend.date}
                className="flex items-center justify-between rounded-2xl border border-black/6 bg-[var(--panel-muted)] px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold">{trend.date}</p>
                  <p className="text-sm text-[var(--muted)]">
                    {trend.totalEvents.toLocaleString()} events
                  </p>
                </div>
                <p className="font-mono text-sm text-[var(--accent)]">
                  ${trend.totalRevenue.toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
        <div className="panel-card">
          <div className="panel-header">
            <div>
              <p className="panel-eyebrow">Breakdown</p>
              <h2 className="panel-title">Top event families</h2>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            {topEvents.map((event) => (
              <div
                key={event.eventName}
                className="flex items-center justify-between rounded-2xl border border-black/6 px-4 py-3"
              >
                <span className="font-semibold">{event.eventName}</span>
                <span className="font-mono text-sm text-[var(--muted)]">
                  {event.totalEvents}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
      {/* SENIOR NOTE: Dashboard cards need names that match the math; mislabeled approximate metrics cause trust damage even when the code works. */}
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel-card">
      <p className="panel-eyebrow">{label}</p>
      <p className="mt-4 text-3xl font-extrabold tracking-tight">{value}</p>
    </div>
  );
}
