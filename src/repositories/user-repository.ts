/**
 * What this file does:
 * Owns user lookups and admin-facing user updates.
 * What calls it:
 * src/services/auth-service.ts and src/services/user-service.ts.
 * What it calls:
 * Prisma user queries through src/lib/prisma/client.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Letting "disabled" users continue authenticating because the login query only checks email.
 */
import { prisma } from "@/lib/prisma/client";
import type { DbClient } from "@/types/db";

function getDb(db?: DbClient) {
  return db ?? prisma;
}

export async function findActiveUserByEmail(email: string, db?: DbClient) {
  return getDb(db).user.findFirst({
    where: {
      email,
      isActive: true,
    },
  });
}

export async function listUsers(db?: DbClient) {
  return getDb(db).user.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });
}

export async function countActiveAdmins(db?: DbClient) {
  return getDb(db).user.count({
    where: {
      role: "ADMIN",
      isActive: true,
    },
  });
}

export async function updateUserRole(
  userId: string,
  role: "ADMIN" | "ANALYST" | "INGESTOR" | "VIEWER",
  db?: DbClient,
) {
  return getDb(db).user.update({
    where: {
      id: userId,
    },
    data: {
      role,
    },
  });
}

export async function findUserById(userId: string, db?: DbClient) {
  return getDb(db).user.findUnique({
    where: {
      id: userId,
    },
  });
}

// SENIOR NOTE: User admin code needs invariants like "at least one admin remains" or support teams eventually lock themselves out.
