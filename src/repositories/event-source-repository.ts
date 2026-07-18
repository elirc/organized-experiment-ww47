/**
 * What this file does:
 * Resolves ingestion sources and exposes source metadata to reporting code.
 * What calls it:
 * src/services/event-ingestion-service.ts and src/services/metric-query-service.ts.
 * What it calls:
 * Prisma eventSource queries through src/lib/prisma/client.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Looking up sources by name in production paths instead of using stable keys or ids.
 */
import { prisma } from "@/lib/prisma/client";
import type { DbClient } from "@/types/db";

function getDb(db?: DbClient) {
  return db ?? prisma;
}

export async function findActiveEventSourceByKey(
  ingestionKey: string,
  db?: DbClient,
) {
  return getDb(db).eventSource.findFirst({
    where: {
      ingestionKey,
      status: "ACTIVE",
    },
  });
}

export async function listEventSources(db?: DbClient) {
  return getDb(db).eventSource.findMany({
    orderBy: {
      name: "asc",
    },
    select: {
      id: true,
      name: true,
      status: true,
    },
  });
}

// SENIOR NOTE: Disabling a source must affect ingestion lookups immediately or "paused" pipelines keep writing data.
