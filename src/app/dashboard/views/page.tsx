import { MetricViewsPanel } from "@/components/dashboard/metric-views-panel";
import { requirePageSession } from "@/lib/auth/session";

export default async function MetricViewsPage() {
  await requirePageSession("create_metric_views");

  return (
    <div className="space-y-6">
      <section className="panel-card">
        <p className="panel-eyebrow">Collaboration</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight">
          Metric views
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-8 text-[var(--muted)]">
          Saved views turn repeated reporting questions into stable presets while
          preserving private ownership and shared visibility rules.
        </p>
      </section>
      <MetricViewsPanel />
    </div>
  );
}
