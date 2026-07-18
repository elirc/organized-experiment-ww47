/**
 * What this file does:
 * Owns login and logout workflows, including password verification, session creation, and audit logging.
 * What calls it:
 * src/app/api/auth/login/route.ts and src/app/api/auth/logout/route.ts.
 * What it calls:
 * src/repositories/user-repository.ts, src/repositories/session-repository.ts, src/repositories/audit-log-repository.ts, and src/lib/auth/password.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Returning different error messages for "unknown email" and "wrong password," which leaks account existence.
 */
import { prisma } from "@/lib/prisma/client";
import { AppError } from "@/lib/http/app-error";
import { verifyPassword } from "@/lib/auth/password";
import {
  createOpaqueSessionToken,
  getSessionExpiryDate,
  hashSessionToken,
} from "@/lib/auth/session";
import { createAuditLog } from "@/repositories/audit-log-repository";
import { createSessionRecord, deleteSessionByTokenHash } from "@/repositories/session-repository";
import { findActiveUserByEmail } from "@/repositories/user-repository";

export async function loginUser(credentials: {
  email: string;
  password: string;
}) {
  const user = await findActiveUserByEmail(credentials.email);

  if (!user || !verifyPassword(credentials.password, user.passwordHash)) {
    await createAuditLog({
      action: "LOGIN_FAILURE",
      entityType: "User",
      detail: {
        email: credentials.email,
      },
    });

    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  const sessionToken = createOpaqueSessionToken();
  const expiresAt = getSessionExpiryDate();

  await prisma.$transaction(async (tx) => {
    await createSessionRecord(
      {
        userId: user.id,
        tokenHash: hashSessionToken(sessionToken),
        expiresAt,
      },
      tx,
    );

    await createAuditLog(
      {
        actorUserId: user.id,
        action: "LOGIN_SUCCESS",
        entityType: "Session",
        detail: {
          email: user.email,
        },
      },
      tx,
    );
  });

  return {
    sessionToken,
    expiresAt,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
  };
}

export async function logoutUser(sessionToken: string | undefined, actorUserId?: string) {
  if (!sessionToken) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    await deleteSessionByTokenHash(hashSessionToken(sessionToken), tx);

    await createAuditLog(
      {
        actorUserId: actorUserId ?? null,
        action: "LOGOUT",
        entityType: "Session",
        detail: {},
      },
      tx,
    );
  });
}

// SENIOR NOTE: Authentication services should treat failed login attempts as security-relevant events, not harmless validation misses.
