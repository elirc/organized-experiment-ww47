/**
 * What this file does:
 * Validates and persists raw ingestion events after resolving the event source key.
 * What calls it:
 * src/app/api/events/route.ts.
 * What it calls:
 * src/repositories/event-source-repository.ts, src/repositories/analytics-event-repository.ts, and src/repositories/audit-log-repository.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Writing raw events before verifying the source key and then trying to "clean up bad data later."
 */
import { prisma } from "@/lib/prisma/client";
import { AppError } from "@/lib/http/app-error";
import { createAuditLog } from "@/repositories/audit-log-repository";
import { createAnalyticsEvent } from "@/repositories/analytics-event-repository";
import { findActiveEventSourceByKey } from "@/repositories/event-source-repository";

export async function ingestAnalyticsEvent(input: {
  sourceKey: string;
  eventName: string;
  occurredAt: Date;
  pagePath: string;
  country: string;
  userExternalId?: string;
  revenueAmount?: number;
  metadata: Record<string, string | number | boolean>;
}) {
  const eventSource = await findActiveEventSourceByKey(input.sourceKey);

  if (!eventSource) {
    throw new AppError(401, "INVALID_SOURCE_KEY", "Unknown or disabled source key.");
  }

  return prisma.$transaction(async (tx) => {
    const event = await createAnalyticsEvent(
      {
        sourceId: eventSource.id,
        eventName: input.eventName,
        occurredAt: input.occurredAt,
        pagePath: input.pagePath,
        country: input.country,
        userExternalId: input.userExternalId,
        revenueAmount: input.revenueAmount,
        metadata: input.metadata,
      },
      tx,
    );

    await createAuditLog(
      {
        action: "EVENT_INGESTED",
        entityType: "AnalyticsEvent",
        entityId: event.id,
        detail: {
          sourceId: eventSource.id,
          eventName: event.eventName,
        },
      },
      tx,
    );

    return {
      id: event.id,
      sourceName: eventSource.name,
      eventName: event.eventName,
      occurredAt: event.occurredAt,
    };
  });
}

// SENIOR NOTE: Ingestion failures should happen before persistence whenever possible because analytics backfills are expensive and politically painful.
