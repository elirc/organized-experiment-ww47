/**
 * What this file does:
 * Exposes read-oriented raw event queries for operator views.
 * What calls it:
 * src/app/api/events/recent/route.ts.
 * What it calls:
 * src/repositories/analytics-event-repository.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Letting UI code decide query limits and accidentally shipping an unbounded raw-event endpoint.
 */
import { listRecentAnalyticsEvents } from "@/repositories/analytics-event-repository";

export async function getRecentAnalyticsEvents() {
  return listRecentAnalyticsEvents(25);
}

// SENIOR NOTE: Raw event endpoints need tight limits because operators eventually point them at weeks of traffic during incidents.
