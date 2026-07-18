import { JobsPanel } from "@/components/dashboard/jobs-panel";
import { requirePageSession } from "@/lib/auth/session";

export default async function JobsPage() {
  await requirePageSession("manage_jobs");

  return (
    <div className="space-y-6">
      <section className="panel-card">
        <p className="panel-eyebrow">Operations</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight">
          Aggregation jobs
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-8 text-[var(--muted)]">
          Queue a daily rollup, process the next pending run, and inspect the
          status history without digging through raw logs.
        </p>
      </section>
      <JobsPanel />
    </div>
  );
}
