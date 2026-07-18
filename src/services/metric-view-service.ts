/**
 * What this file does:
 * Owns saved metric view listing and creation rules.
 * What calls it:
 * src/app/api/metric-views/route.ts.
 * What it calls:
 * src/repositories/metric-view-repository.ts and src/repositories/audit-log-repository.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Trusting client-sent owner ids instead of deriving ownership from the authenticated session.
 */
import type { AppSession } from "@/types/auth";
import { prisma } from "@/lib/prisma/client";
import { createAuditLog } from "@/repositories/audit-log-repository";
import {
  createMetricView,
  listMetricViewsVisibleToSession,
} from "@/repositories/metric-view-repository";

export async function listMetricViews(session: AppSession) {
  return listMetricViewsVisibleToSession(session);
}

export async function createSavedMetricView(
  session: AppSession,
  input: {
    name: string;
    visibility: "PRIVATE" | "SHARED";
    filters: {
      startDate: string;
      endDate: string;
      eventNames: string[];
      countries: string[];
      sourceIds: string[];
    };
  },
) {
  return prisma.$transaction(async (tx) => {
    const metricView = await createMetricView(
      {
        name: input.name,
        visibility: input.visibility,
        filters: input.filters,
        ownerUserId: session.userId,
      },
      tx,
    );

    await createAuditLog(
      {
        actorUserId: session.userId,
        action: "METRIC_VIEW_CREATED",
        entityType: "MetricView",
        entityId: metricView.id,
        detail: {
          visibility: input.visibility,
        },
      },
      tx,
    );

    return metricView;
  });
}

// SENIOR NOTE: Ownership should be derived from the authenticated actor every time, or clients will eventually spoof it.
