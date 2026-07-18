"use client";

/**
 * What this file does:
 * Shows aggregation job history and exposes enqueue/process controls.
 * What calls it:
 * src/app/dashboard/jobs/page.tsx.
 * What it calls:
 * src/hooks/use-jobs.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Triggering background jobs directly in the component without a durable server-side job record.
 */
import { formatISO, subDays } from "date-fns";
import { useState } from "react";
import {
  useAggregationJobs,
  useEnqueueAggregationJob,
  useProcessNextJob,
} from "@/hooks/use-jobs";

export function JobsPanel() {
  const [targetDate, setTargetDate] = useState(
    formatISO(subDays(new Date(), 1), { representation: "date" }),
  );
  const jobsQuery = useAggregationJobs();
  const enqueueMutation = useEnqueueAggregationJob();
  const processMutation = useProcessNextJob();

  return (
    <div className="space-y-6">
      <section className="panel-card">
        <div className="panel-header">
          <div>
            <p className="panel-eyebrow">Queue control</p>
            <h2 className="panel-title">Daily rollup orchestration</h2>
          </div>
        </div>
        <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-end">
          <div className="w-full max-w-xs space-y-2">
            <label className="text-sm font-semibold text-[var(--muted)]">
              Target date
            </label>
            <input
              className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3"
              type="date"
              value={targetDate}
              onChange={(event) => setTargetDate(event.target.value)}
            />
          </div>
          <button
            className="rounded-2xl bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-white"
            disabled={enqueueMutation.isPending}
            onClick={() => enqueueMutation.mutate({ targetDate })}
            type="button"
          >
            {enqueueMutation.isPending ? "Queueing..." : "Enqueue job"}
          </button>
          <button
            className="rounded-2xl border border-black/10 px-4 py-3 text-sm font-semibold"
            disabled={processMutation.isPending}
            onClick={() => processMutation.mutate()}
            type="button"
          >
            {processMutation.isPending ? "Processing..." : "Process next queued job"}
          </button>
        </div>
      </section>
      <section className="panel-card">
        <div className="panel-header">
          <div>
            <p className="panel-eyebrow">History</p>
            <h2 className="panel-title">Aggregation job runs</h2>
          </div>
        </div>
        <div className="mt-5 overflow-hidden rounded-[1.5rem] border border-black/8">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--panel-muted)] text-[var(--muted)]">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Queued by</th>
                <th className="px-4 py-3">Error</th>
              </tr>
            </thead>
            <tbody>
              {jobsQuery.data?.map((job) => (
                <tr key={job.id} className="border-t border-black/6 bg-white/70">
                  <td className="px-4 py-3 font-medium">
                    {job.targetDate.slice(0, 10)}
                  </td>
                  <td className="px-4 py-3">{job.status}</td>
                  <td className="px-4 py-3">{job.createdBy.name}</td>
                  <td className="px-4 py-3 text-[var(--muted)]">
                    {job.errorMessage ?? "None"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {/* SENIOR NOTE: Operator controls should always reflect queued state from the server, not assume the UI knows whether work is already running. */}
    </div>
  );
}
