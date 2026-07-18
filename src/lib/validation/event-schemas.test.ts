/**
 * This test matters because analytics ingestion bugs often start with "almost valid" payloads that slip through and poison downstream jobs.
 * It catches the production bug where malformed events make it into storage and later explode inside aggregations or reporting code.
 */
import { describe, expect, it } from "vitest";
import { eventIngestionSchema } from "@/lib/validation/event-schemas";

describe("eventIngestionSchema", () => {
  it("rejects a negative revenue payload", () => {
    const result = eventIngestionSchema.safeParse({
      sourceKey: "src_web_demo_key",
      eventName: "subscription_started",
      occurredAt: "2026-04-16T00:00:00.000Z",
      pagePath: "/checkout",
      country: "US",
      revenueAmount: -10,
      metadata: {},
    });

    expect(result.success).toBe(false);
  });
});
