import type { AppSession, UserRole } from "@/types/auth";

export function buildSession(role: UserRole, overrides?: Partial<AppSession>): AppSession {
  return {
    sessionId: "sess_demo",
    userId: "cm0000000000000000000001",
    email: `${role.toLowerCase()}@example.com`,
    name: `${role} User`,
    role,
    expiresAt: new Date("2030-01-01T00:00:00.000Z"),
    ...overrides,
  };
}
