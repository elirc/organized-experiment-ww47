/**
 * What this file does:
 * Creates the singleton Prisma client used by repositories and scripts.
 * What calls it:
 * Repository files in src/repositories/* and the background script in scripts/process-queued-jobs.ts.
 * What it calls:
 * The generated PrismaClient from @prisma/client.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Instantiating a new PrismaClient inside every request and then wondering why connections pile up in development.
 */
import { PrismaClient } from "@prisma/client";

declare global {
  var __adminAnalyticsPrisma__: PrismaClient | undefined;
}

export const prisma =
  global.__adminAnalyticsPrisma__ ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  global.__adminAnalyticsPrisma__ = prisma;
}

// SENIOR NOTE: Reusing the client across hot reloads avoids a local-only bug where dev looks fine until PostgreSQL refuses more connections.
