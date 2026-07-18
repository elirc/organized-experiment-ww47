/**
 * What this file does:
 * Persists and resolves hashed auth sessions.
 * What calls it:
 * src/lib/auth/session.ts and src/services/auth-service.ts.
 * What it calls:
 * Prisma session queries through src/lib/prisma/client.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Storing raw tokens instead of storing only a hash that can be safely looked up later.
 */
import { prisma } from "@/lib/prisma/client";
import type { DbClient } from "@/types/db";

function getDb(db?: DbClient) {
  return db ?? prisma;
}

export async function createSessionRecord(
  data: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  },
  db?: DbClient,
) {
  return getDb(db).session.create({
    data,
  });
}

export async function findSessionByTokenHash(tokenHash: string, db?: DbClient) {
  return getDb(db).session.findUnique({
    where: {
      tokenHash,
    },
    include: {
      user: true,
    },
  });
}

export async function deleteSessionByTokenHash(tokenHash: string, db?: DbClient) {
  return getDb(db).session.deleteMany({
    where: {
      tokenHash,
    },
  });
}

// SENIOR NOTE: Any repository that bypasses token hashing would instantly turn a cookie leak into plain-text session theft.
