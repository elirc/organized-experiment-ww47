/**
 * What this file does:
 * Validates job enqueue and processor inputs for aggregation workflows.
 * What calls it:
 * src/app/api/jobs/aggregation/route.ts and src/app/api/internal/jobs/process-next/route.ts.
 * What it calls:
 * Zod date coercion and literal constraints.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Accepting arbitrary job types or date shapes and then debugging broken scheduler data later.
 */
import { z } from "zod";

export const enqueueAggregationJobSchema = z.object({
  targetDate: z.coerce.date(),
});

export const processQueuedJobsSchema = z.object({
  maxJobs: z.number().int().min(1).max(10).default(1),
});

// SENIOR NOTE: Background job inputs are still untrusted inputs, especially when internal routes get exposed through a load balancer by accident.
