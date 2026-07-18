/**
 * What this file does:
 * Owns persistence for queued and completed aggregation jobs.
 * What calls it:
 * src/services/aggregation-job-service.ts.
 * What it calls:
 * Prisma aggregationJobRun queries through src/lib/prisma/client.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Updating job state without checking the prior state, which makes races and duplicate processors impossible to debug.
 */
import { prisma } from "@/lib/prisma/client";
import type { DbClient } from "@/types/db";

function getDb(db?: DbClient) {
  return db ?? prisma;
}

export async function createQueuedAggregationJob(
  targetDate: Date,
  createdById: string,
  db?: DbClient,
) {
  return getDb(db).aggregationJobRun.create({
    data: {
      jobType: "DAILY_EVENT_ROLLUP",
      targetDate,
      status: "QUEUED",
      createdById,
      updatedById: createdById,
    },
  });
}

export async function listAggregationJobs(db?: DbClient) {
  return getDb(db).aggregationJobRun.findMany({
    orderBy: {
      queuedAt: "desc",
    },
    include: {
      createdBy: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });
}

export async function findNextQueuedAggregationJob(db?: DbClient) {
  return getDb(db).aggregationJobRun.findFirst({
    where: {
      status: "QUEUED",
    },
    orderBy: {
      queuedAt: "asc",
    },
  });
}

export async function updateAggregationJob(
  jobId: string,
  data: {
    status: "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED";
    startedAt?: Date | null;
    completedAt?: Date | null;
    errorMessage?: string | null;
    updatedById?: string | null;
  },
  db?: DbClient,
) {
  return getDb(db).aggregationJobRun.update({
    where: {
      id: jobId,
    },
    data,
  });
}

export async function findAggregationJobById(jobId: string, db?: DbClient) {
  return getDb(db).aggregationJobRun.findUnique({
    where: {
      id: jobId,
    },
    include: {
      createdBy: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });
}

// SENIOR NOTE: Queue ordering matters for replay safety; "latest first" feels intuitive but makes backfills behave unpredictably.
