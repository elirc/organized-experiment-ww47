/**
 * What this file does:
 * Defines reusable metric and saved-view validation at the API boundary.
 * What calls it:
 * src/app/api/metrics/* routes and src/app/api/metric-views/route.ts.
 * What it calls:
 * Zod parsing helpers only.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Mixing query-string parsing inside services so the business layer becomes coupled to HTTP details.
 */
import { z } from "zod";

export const metricFilterSchema = z.object({
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  eventNames: z.array(z.string().min(2).max(64)).default([]),
  countries: z.array(z.string().length(2)).default([]),
  sourceIds: z.array(z.string().cuid()).default([]),
});

export const metricViewCreateSchema = z.object({
  name: z.string().min(3).max(80),
  visibility: z.enum(["PRIVATE", "SHARED"]),
  filters: metricFilterSchema.extend({
    startDate: z.string(),
    endDate: z.string(),
  }),
});

export function parseMetricFilterSearchParams(searchParams: URLSearchParams) {
  const eventNames = searchParams.getAll("eventName");
  const countries = searchParams.getAll("country");
  const sourceIds = searchParams.getAll("sourceId");

  return metricFilterSchema.parse({
    startDate: searchParams.get("startDate"),
    endDate: searchParams.get("endDate"),
    eventNames,
    countries,
    sourceIds,
  });
}

// SENIOR NOTE: Query parsing bugs become silent reporting bugs because users trust charts that "look plausible."
