/**
 * What this file does:
 * Stores precomputed daily rollups and serves rollup rows to metric services.
 * What calls it:
 * src/services/aggregation-job-service.ts and src/services/metric-query-service.ts.
 * What it calls:
 * Prisma dailyMetricRollup queries through src/lib/prisma/client.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Appending new aggregate rows without replacing the prior bucket, which silently doubles totals after reruns.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma/client";
import type { DbClient } from "@/types/db";

type MetricFilter = {
  startDate: Date;
  endDate: Date;
  eventNames: string[];
  countries: string[];
  sourceIds: string[];
};

function getDb(db?: DbClient) {
  return db ?? prisma;
}

export async function replaceDailyRollupsForDate(
  targetDate: Date,
  rows: {
    bucketDate: Date;
    eventName: string;
    sourceId: string;
    country: string;
    totalEvents: number;
    totalUniqueActors: number;
    totalRevenue: Prisma.Decimal | Prisma.DecimalJsLike | number | string;
    lastAggregatedAt: Date;
  }[],
  db?: DbClient,
) {
  const database = getDb(db);

  await database.dailyMetricRollup.deleteMany({
    where: {
      bucketDate: targetDate,
    },
  });

  if (!rows.length) {
    return;
  }

  await database.dailyMetricRollup.createMany({
    data: rows,
  });
}

export async function findRollupsByFilter(filter: MetricFilter, db?: DbClient) {
  return getDb(db).dailyMetricRollup.findMany({
    where: {
      bucketDate: {
        gte: filter.startDate,
        lte: filter.endDate,
      },
      ...(filter.eventNames.length
        ? {
            eventName: {
              in: filter.eventNames,
            },
          }
        : {}),
      ...(filter.countries.length
        ? {
            country: {
              in: filter.countries,
            },
          }
        : {}),
      ...(filter.sourceIds.length
        ? {
            sourceId: {
              in: filter.sourceIds,
            },
          }
        : {}),
    },
    include: {
      source: {
        select: {
          name: true,
        },
      },
    },
    orderBy: [{ bucketDate: "asc" }, { eventName: "asc" }],
  });
}

// SENIOR NOTE: Rollup replacement is a data-correctness boundary, so reruns must be idempotent instead of additive.
