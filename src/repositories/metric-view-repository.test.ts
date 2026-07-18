/**
 * This test matters because owner-scoped data leaks are common in "single-tenant" products where engineers forget that user-level privacy still exists.
 * It catches the production bug where a non-admin user can query another user's private saved metric views.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildSession } from "@/test-utils/session-fixtures";

const findManyMock = vi.fn();

vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    metricView: {
      findMany: findManyMock,
    },
  },
}));

describe("listMetricViewsVisibleToSession", () => {
  beforeEach(() => {
    findManyMock.mockReset();
    findManyMock.mockResolvedValue([]);
  });

  it("scopes non-admin queries to the owner or shared views", async () => {
    const { listMetricViewsVisibleToSession } = await import(
      "./metric-view-repository"
    );

    await listMetricViewsVisibleToSession(
      buildSession("ANALYST", { userId: "cm0000000000000000000042" }),
    );

    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { ownerUserId: "cm0000000000000000000042" },
            { visibility: "SHARED" },
          ],
        },
      }),
    );
  });
});
