/**
 * What this file does:
 * Builds dashboard-ready metric summaries from precomputed rollups.
 * What calls it:
 * src/app/api/metrics/overview/route.ts and src/app/api/metrics/trends/route.ts.
 * What it calls:
 * src/repositories/daily-metric-rollup-repository.ts and src/repositories/event-source-repository.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Returning raw database rows directly and forcing every client to rebuild the same reporting math.
 */
import { Prisma } from "@prisma/client";
import { findRollupsByFilter } from "@/repositories/daily-metric-rollup-repository";
import { listEventSources } from "@/repositories/event-source-repository";

type MetricFilter = {
  startDate: Date;
  endDate: Date;
  eventNames: string[];
  countries: string[];
  sourceIds: string[];
};

export async function getMetricOverview(filter: MetricFilter) {
  const [rollups, sources] = await Promise.all([
    findRollupsByFilter(filter),
    listEventSources(),
  ]);

  const totals = rollups.reduce(
    (accumulator, rollup) => {
      accumulator.totalEvents += rollup.totalEvents;
      accumulator.bucketedUniqueActors += rollup.totalUniqueActors;
      accumulator.totalRevenue = accumulator.totalRevenue.plus(rollup.totalRevenue);

      const existingEvent = accumulator.eventBreakdown.get(rollup.eventName) ?? 0;
      accumulator.eventBreakdown.set(
        rollup.eventName,
        existingEvent + rollup.totalEvents,
      );

      return accumulator;
    },
    {
      totalEvents: 0,
      bucketedUniqueActors: 0,
      totalRevenue: new Prisma.Decimal(0),
      eventBreakdown: new Map<string, number>(),
    },
  );

  return {
    totals: {
      totalEvents: totals.totalEvents,
      bucketedUniqueActors: totals.bucketedUniqueActors,
      totalRevenue: Number(totals.totalRevenue),
      rowsMatched: rollups.length,
    },
    topEvents: Array.from(totals.eventBreakdown.entries())
      .sort((left, right) => right[1] - left[1])
      .slice(0, 5)
      .map(([eventName, totalEvents]) => ({
        eventName,
        totalEvents,
      })),
    availableSources: sources,
  };
}

export async function getMetricTrends(filter: MetricFilter) {
  const rollups = await findRollupsByFilter(filter);
  const byDate = new Map<
    string,
    {
      date: string;
      totalEvents: number;
      totalRevenue: Prisma.Decimal;
    }
  >();

  for (const rollup of rollups) {
    const dateKey = rollup.bucketDate.toISOString().slice(0, 10);
    const existing =
      byDate.get(dateKey) ??
      {
        date: dateKey,
        totalEvents: 0,
        totalRevenue: new Prisma.Decimal(0),
      };

    existing.totalEvents += rollup.totalEvents;
    existing.totalRevenue = existing.totalRevenue.plus(rollup.totalRevenue);
    byDate.set(dateKey, existing);
  }

  return Array.from(byDate.values()).map((row) => ({
    date: row.date,
    totalEvents: row.totalEvents,
    totalRevenue: Number(row.totalRevenue),
  }));
}

// SENIOR NOTE: Distinct-user metrics are easy to overstate when you sum pre-aggregated buckets across time windows, so naming must stay honest.
