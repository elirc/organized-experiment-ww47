/**
 * This test matters because invalid job transitions are how retries and operator actions corrupt state in long-running workflows.
 * It catches the production bug where a completed job accidentally moves back to RUNNING and reprocesses the same reporting window.
 */
import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/http/app-error";
import { assertAggregationJobTransition } from "@/services/aggregation-job-state";

describe("assertAggregationJobTransition", () => {
  it("rejects moving a succeeded job back to running", () => {
    expect(() => assertAggregationJobTransition("SUCCEEDED", "RUNNING")).toThrow(
      AppError,
    );
  });
});
