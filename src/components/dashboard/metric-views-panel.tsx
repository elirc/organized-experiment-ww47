"use client";

/**
 * What this file does:
 * Lists saved metric views and allows authorized users to create new presets.
 * What calls it:
 * src/app/dashboard/views/page.tsx.
 * What it calls:
 * src/hooks/use-metric-views.ts and src/lib/utils/metric-filter.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Sending half-formed filter objects to the API and assuming the server will guess sensible defaults.
 */
import { useState } from "react";
import { useCreateMetricView, useMetricViews } from "@/hooks/use-metric-views";
import { buildDefaultMetricFilter } from "@/lib/utils/metric-filter";

export function MetricViewsPanel() {
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState<"PRIVATE" | "SHARED">("PRIVATE");
  const viewsQuery = useMetricViews();
  const createMutation = useCreateMetricView();

  return (
    <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
      <section className="panel-card">
        <div className="panel-header">
          <div>
            <p className="panel-eyebrow">Create</p>
            <h2 className="panel-title">Saved metric view</h2>
          </div>
        </div>
        <div className="mt-5 space-y-4">
          <input
            className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3"
            placeholder="e.g. Partner Revenue Watch"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <select
            className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3"
            value={visibility}
            onChange={(event) =>
              setVisibility(event.target.value as "PRIVATE" | "SHARED")
            }
          >
            <option value="PRIVATE">Private</option>
            <option value="SHARED">Shared</option>
          </select>
          <button
            className="w-full rounded-2xl bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-white"
            disabled={createMutation.isPending || name.trim().length < 3}
            onClick={() =>
              createMutation.mutate({
                name,
                visibility,
                filters: buildDefaultMetricFilter(),
              })
            }
            type="button"
          >
            {createMutation.isPending ? "Saving..." : "Create metric view"}
          </button>
        </div>
      </section>
      <section className="panel-card">
        <div className="panel-header">
          <div>
            <p className="panel-eyebrow">Library</p>
            <h2 className="panel-title">Visible saved views</h2>
          </div>
        </div>
        <div className="mt-5 space-y-3">
          {viewsQuery.data?.map((view) => (
            <div
              key={view.id}
              className="rounded-[1.5rem] border border-black/8 bg-[var(--panel-muted)] p-4"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-lg font-bold">{view.name}</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {view.owner.name} • {view.visibility}
                  </p>
                </div>
                <span className="rounded-full bg-white px-3 py-1 font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent)]">
                  {view.visibility}
                </span>
              </div>
              <p className="mt-3 text-sm text-[var(--muted)]">
                {view.filters.eventNames.length
                  ? `Events: ${view.filters.eventNames.join(", ")}`
                  : "All event families"}{" "}
                • {view.filters.startDate} to {view.filters.endDate}
              </p>
            </div>
          ))}
        </div>
      </section>
      {/* SENIOR NOTE: Saved views are often treated as harmless metadata, but they still need owner-aware access control. */}
    </div>
  );
}
