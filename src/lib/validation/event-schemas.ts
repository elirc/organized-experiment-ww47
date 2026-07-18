/**
 * What this file does:
 * Validates event ingestion requests before raw events are persisted.
 * What calls it:
 * src/app/api/events/route.ts.
 * What it calls:
 * Zod schema constructors and refinements.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Treating analytics events as "schemaless" and letting malformed payloads poison downstream jobs.
 */
import { z } from "zod";

export const eventIngestionSchema = z.object({
  sourceKey: z.string().min(8),
  eventName: z.string().min(2).max(64),
  occurredAt: z.coerce.date(),
  pagePath: z.string().min(1).max(255),
  country: z.string().length(2).transform((value) => value.toUpperCase()),
  userExternalId: z.string().min(3).max(64).optional(),
  revenueAmount: z.number().min(0).max(100_000).optional(),
  metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
});

// SENIOR NOTE: Unbounded metadata fields are a storage and abuse vector, so even "flexible" event payloads need shape constraints.
