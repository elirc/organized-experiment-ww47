/**
 * What this file does:
 * Persists raw analytics events and exposes event-level reporting queries.
 * What calls it:
 * src/services/event-ingestion-service.ts and src/services/aggregation-job-service.ts.
 * What it calls:
 * Prisma analyticsEvent queries and one raw SQL summary query through src/lib/prisma/client.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Selecting entire JSON payloads for every analytics query when only a few fields are needed.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma/client";
import type { DbClient } from "@/types/db";

function getDb(db?: DbClient) {
  return db ?? prisma;
}

export async function createAnalyticsEvent(
  data: {
    sourceId: string;
    eventName: string;
    occurredAt: Date;
    pagePath: string;
    country: string;
    userExternalId?: string;
    revenueAmount?: number;
    metadata: Prisma.InputJsonObject;
  },
  db?: DbClient,
) {
  return getDb(db).analyticsEvent.create({
    data: {
      sourceId: data.sourceId,
      eventName: data.eventName,
      occurredAt: data.occurredAt,
      pagePath: data.pagePath,
      country: data.country,
      userExternalId: data.userExternalId,
      revenueAmount:
        data.revenueAmount === undefined
          ? undefined
          : new Prisma.Decimal(data.revenueAmount.toFixed(2)),
      metadata: data.metadata,
    },
  });
}

export async function listRecentAnalyticsEvents(limit = 20, db?: DbClient) {
  return getDb(db).analyticsEvent.findMany({
    orderBy: {
      occurredAt: "desc",
    },
    take: limit,
    select: {
      id: true,
      eventName: true,
      occurredAt: true,
      pagePath: true,
      country: true,
      userExternalId: true,
      revenueAmount: true,
      source: {
        select: {
          name: true,
        },
      },
    },
  });
}

type AggregationSummaryRow = {
  bucketDate: Date;
  eventName: string;
  sourceId: string;
  country: string;
  totalEvents: number;
  totalUniqueActors: number;
  totalRevenue: Prisma.Decimal;
};

export async function summarizeEventsForUtcDay(
  startDate: Date,
  endDate: Date,
  db?: DbClient,
) {
  return getDb(db).$queryRaw<AggregationSummaryRow[]>(Prisma.sql`
    SELECT
      DATE("occurredAt") AS "bucketDate",
      "eventName",
      "sourceId",
      "country",
      COUNT(*)::int AS "totalEvents",
      COUNT(DISTINCT COALESCE("userExternalId", "id"))::int AS "totalUniqueActors",
      COALESCE(SUM("revenueAmount"), 0)::numeric AS "totalRevenue"
    FROM "AnalyticsEvent"
    WHERE "occurredAt" >= ${startDate}
      AND "occurredAt" < ${endDate}
    GROUP BY DATE("occurredAt"), "eventName", "sourceId", "country"
  `);
}

// SENIOR NOTE: Analytics queries are where accidental full-table scans hide; every new filter or time range needs index discipline.
