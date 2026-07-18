/**
 * This test matters because admin-only endpoints are a high-risk security boundary.
 * It catches the production bug where a route looks hidden in the UI but still accepts requests from lower-privilege roles.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildSession } from "@/test-utils/session-fixtures";

const getRequestSessionMock = vi.fn();

vi.mock("@/lib/auth/session", () => ({
  getRequestSession: getRequestSessionMock,
}));

describe("GET /api/users", () => {
  beforeEach(() => {
    getRequestSessionMock.mockReset();
  });

  it("rejects a viewer session with 403", async () => {
    getRequestSessionMock.mockResolvedValue(buildSession("VIEWER"));

    const { GET } = await import("./route");
    const response = await GET(new Request("http://localhost/api/users"));
    const payload = await response.json();

    expect(response.status).toBe(403);
    expect(payload.error.code).toBe("FORBIDDEN");
  });
});
