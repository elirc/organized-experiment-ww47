/**
 * What this file does:
 * Persists saved metric view presets and scopes them by role and owner.
 * What calls it:
 * src/services/metric-view-service.ts.
 * What it calls:
 * Prisma metricView queries through src/lib/prisma/client.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Forgetting the owner filter and accidentally leaking one user's private saved views to everyone else.
 */
import type { Prisma } from "@prisma/client";
import type { AppSession } from "@/types/auth";
import { prisma } from "@/lib/prisma/client";
import type { DbClient } from "@/types/db";

function getDb(db?: DbClient) {
  return db ?? prisma;
}

export async function createMetricView(
  data: {
    name: string;
    visibility: "PRIVATE" | "SHARED";
    filters: Prisma.InputJsonObject;
    ownerUserId: string;
  },
  db?: DbClient,
) {
  return getDb(db).metricView.create({
    data,
    include: {
      owner: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });
}

export async function listMetricViewsVisibleToSession(
  session: AppSession,
  db?: DbClient,
) {
  return getDb(db).metricView.findMany({
    where:
      session.role === "ADMIN"
        ? undefined
        : {
            OR: [
              // We scope by ownerUserId here so private metric views remain isolated even in a single-tenant app.
              { ownerUserId: session.userId },
              { visibility: "SHARED" },
            ],
          },
    include: {
      owner: {
        select: {
          name: true,
          email: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

// SENIOR NOTE: "Single tenant" does not mean "no isolation" when users can save data that should stay private.
