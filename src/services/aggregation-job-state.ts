/**
 * What this file does:
 * Defines the legal state transitions for aggregation jobs.
 * What calls it:
 * src/services/aggregation-job-service.ts and tests in src/services/aggregation-job-state.test.ts.
 * What it calls:
 * Static transition rules defined in this file only.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Letting any state transition happen because "the UI won't send that," which is how bad retries corrupt operations data.
 */
import { AppError } from "@/lib/http/app-error";

export const allowedAggregationTransitions = {
  QUEUED: ["RUNNING", "FAILED"],
  RUNNING: ["SUCCEEDED", "FAILED"],
  SUCCEEDED: [],
  FAILED: [],
} as const;

export type AggregationJobStatus = keyof typeof allowedAggregationTransitions;

export function assertAggregationJobTransition(
  currentStatus: AggregationJobStatus,
  nextStatus: AggregationJobStatus,
) {
  const allowedTargets = allowedAggregationTransitions[
    currentStatus
  ] as readonly AggregationJobStatus[];

  if (!allowedTargets.includes(nextStatus)) {
    throw new AppError(
      409,
      "INVALID_JOB_TRANSITION",
      `Cannot transition aggregation job from ${currentStatus} to ${nextStatus}.`,
    );
  }
}

// SENIOR NOTE: State-machine bugs are subtle because the first few happy-path demos often work while retries quietly rot data over time.
