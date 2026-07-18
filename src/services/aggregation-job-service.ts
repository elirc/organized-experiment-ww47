/**
 * What this file does:
 * Enqueues daily rollup jobs, claims queued jobs, computes aggregates, and records job outcomes.
 * What calls it:
 * src/app/api/jobs/aggregation/route.ts, src/app/api/internal/jobs/process-next/route.ts, and scripts/process-queued-jobs.ts.
 * What it calls:
 * Aggregation repositories, audit logging, and the transition guard in src/services/aggregation-job-state.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Mixing queue state updates and heavy aggregation work in one unreadable function without clear failure handling.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma/client";
import { AppError } from "@/lib/http/app-error";
import { addUtcDays, startOfUtcDay } from "@/lib/utils/date";
import { createAuditLog } from "@/repositories/audit-log-repository";
import {
  createQueuedAggregationJob,
  findAggregationJobById,
  findNextQueuedAggregationJob,
  listAggregationJobs,
  updateAggregationJob,
} from "@/repositories/aggregation-job-repository";
import { summarizeEventsForUtcDay } from "@/repositories/analytics-event-repository";
import { replaceDailyRollupsForDate } from "@/repositories/daily-metric-rollup-repository";
import { assertAggregationJobTransition } from "@/services/aggregation-job-state";

export async function enqueueDailyAggregationJob(input: {
  targetDate: Date;
  actorUserId: string;
}) {
  const targetDate = startOfUtcDay(input.targetDate);
  const existingJobs = await listAggregationJobs();
  const existingOpenJob = existingJobs.find(
    (job) =>
      startOfUtcDay(job.targetDate).getTime() === targetDate.getTime() &&
      ["QUEUED", "RUNNING"].includes(job.status),
  );

  if (existingOpenJob) {
    throw new AppError(
      409,
      "JOB_ALREADY_OPEN",
      "A queued or running job already exists for that date.",
    );
  }

  return prisma.$transaction(async (tx) => {
    const job = await createQueuedAggregationJob(targetDate, input.actorUserId, tx);

    await createAuditLog(
      {
        actorUserId: input.actorUserId,
        action: "JOB_ENQUEUED",
        entityType: "AggregationJobRun",
        entityId: job.id,
        detail: {
          targetDate: targetDate.toISOString(),
        },
      },
      tx,
    );

    return job;
  });
}

export async function listQueuedAndHistoricalAggregationJobs() {
  return listAggregationJobs();
}

export async function processNextQueuedAggregationJob(input: {
  actorUserId: string | null;
}) {
  const claimedJob = await prisma.$transaction(async (tx) => {
    const nextJob = await findNextQueuedAggregationJob(tx);

    if (!nextJob) {
      return null;
    }

    assertAggregationJobTransition(nextJob.status, "RUNNING");

    const claimResult = await tx.aggregationJobRun.updateMany({
      where: {
        id: nextJob.id,
        status: "QUEUED",
      },
      data: {
        status: "RUNNING",
        startedAt: new Date(),
        updatedById: input.actorUserId ?? nextJob.createdById,
      },
    });

    if (claimResult.count !== 1) {
      return null;
    }

    const runningJob = await tx.aggregationJobRun.findUniqueOrThrow({
      where: {
        id: nextJob.id,
      },
    });

    await createAuditLog(
      {
        actorUserId: input.actorUserId,
        action: "JOB_STARTED",
        entityType: "AggregationJobRun",
        entityId: runningJob.id,
        detail: {
          targetDate: runningJob.targetDate.toISOString(),
        },
      },
      tx,
    );

    return runningJob;
  });

  if (!claimedJob) {
    return null;
  }

  const targetDate = startOfUtcDay(claimedJob.targetDate);
  const endDate = addUtcDays(targetDate, 1);

  try {
    const summaryRows = await summarizeEventsForUtcDay(targetDate, endDate);

    await prisma.$transaction(async (tx) => {
      await replaceDailyRollupsForDate(
        targetDate,
        summaryRows.map((row) => ({
          ...row,
          bucketDate: targetDate,
          totalRevenue:
            row.totalRevenue instanceof Prisma.Decimal
              ? row.totalRevenue
              : new Prisma.Decimal(row.totalRevenue),
          lastAggregatedAt: new Date(),
        })),
        tx,
      );

      assertAggregationJobTransition("RUNNING", "SUCCEEDED");

      await updateAggregationJob(
        claimedJob.id,
        {
          status: "SUCCEEDED",
          completedAt: new Date(),
          errorMessage: null,
          updatedById: input.actorUserId ?? claimedJob.createdById,
        },
        tx,
      );

      await createAuditLog(
        {
          actorUserId: input.actorUserId,
          action: "JOB_COMPLETED",
          entityType: "AggregationJobRun",
          entityId: claimedJob.id,
          detail: {
            targetDate: targetDate.toISOString(),
            rowsCreated: summaryRows.length,
          },
        },
        tx,
      );
    });

    return findAggregationJobById(claimedJob.id);
  } catch (error) {
    await prisma.$transaction(async (tx) => {
      assertAggregationJobTransition("RUNNING", "FAILED");

      await updateAggregationJob(
        claimedJob.id,
        {
          status: "FAILED",
          completedAt: new Date(),
          errorMessage: error instanceof Error ? error.message : "Unknown failure",
          updatedById: input.actorUserId ?? claimedJob.createdById,
        },
        tx,
      );

      await createAuditLog(
        {
          actorUserId: input.actorUserId,
          action: "JOB_FAILED",
          entityType: "AggregationJobRun",
          entityId: claimedJob.id,
          detail: {
            error: error instanceof Error ? error.message : "Unknown failure",
          },
        },
        tx,
      );
    });

    throw error;
  }
}

// SENIOR NOTE: Claiming queued work must be atomic or two processors will both succeed locally while only one set of aggregates should exist.
