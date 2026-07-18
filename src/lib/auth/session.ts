/**
 * What this file does:
 * Resolves dashboard sessions from cookies and provides page-level auth helpers.
 * What calls it:
 * src/lib/http/route-guards.ts, src/app/dashboard/* pages, and auth routes.
 * What it calls:
 * next/headers for server cookies, next/navigation for redirects, and src/repositories/session-repository.ts for persistence.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Trusting cookie contents directly instead of hashing the token and looking up the stored session.
 */
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { AppSession, Permission } from "@/types/auth";
import { hasPermission } from "@/lib/auth/permissions";
import {
  deleteSessionByTokenHash,
  findSessionByTokenHash,
} from "@/repositories/session-repository";

export const SESSION_COOKIE_NAME = "admin_analytics_session";
const SESSION_DURATION_DAYS = 14;

export function createOpaqueSessionToken() {
  return randomBytes(32).toString("hex");
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function getSessionExpiryDate() {
  const expiry = new Date();
  expiry.setDate(expiry.getDate() + SESSION_DURATION_DAYS);
  return expiry;
}

export async function getSessionFromToken(
  token: string | undefined | null,
): Promise<AppSession | null> {
  if (!token) {
    return null;
  }

  const sessionRecord = await findSessionByTokenHash(hashSessionToken(token));

  if (!sessionRecord || sessionRecord.expiresAt <= new Date()) {
    return null;
  }

  return {
    sessionId: sessionRecord.id,
    userId: sessionRecord.user.id,
    email: sessionRecord.user.email,
    name: sessionRecord.user.name,
    role: sessionRecord.user.role,
    expiresAt: sessionRecord.expiresAt,
  };
}

export async function getRequestSession(request: Request) {
  const cookieHeader = request.headers.get("cookie");
  const sessionToken = cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`))
    ?.split("=")[1];

  return getSessionFromToken(sessionToken);
}

export async function getPageSession() {
  const cookieStore = await cookies();
  return getSessionFromToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
}

export async function requirePageSession(permission?: Permission) {
  const session = await getPageSession();

  if (!session) {
    redirect("/login");
  }

  if (permission && !hasPermission(session.role, permission)) {
    redirect("/dashboard");
  }

  return session;
}

export async function destroySessionFromRequest(request: Request) {
  const session = await getRequestSession(request);

  if (!session) {
    return;
  }

  await deleteSessionByTokenHash(
    hashSessionToken(
      request.headers
        .get("cookie")
        ?.split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`))
        ?.split("=")[1] ?? "",
    ),
  );
}

// SENIOR NOTE: Session expiry must be enforced on read, not just on write, or stale sessions stay valid whenever cleanup jobs lag.
