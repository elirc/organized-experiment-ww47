/**
 * What this file does:
 * Hashes and verifies demo passwords for the local auth flow.
 * What calls it:
 * src/services/auth-service.ts and prisma/seed.ts.
 * What it calls:
 * Node's scryptSync function from the crypto module.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Comparing plain text passwords directly or changing the hashing format without a migration plan.
 */
import { timingSafeEqual, scryptSync } from "node:crypto";

const PASSWORD_PREFIX = "demo";
const PASSWORD_SALT = "admin-analytics-salt";

export function hashPassword(password: string) {
  const derivedKey = scryptSync(password, PASSWORD_SALT, 64).toString("hex");
  return `${PASSWORD_PREFIX}:${derivedKey}`;
}

export function verifyPassword(password: string, storedHash: string) {
  const [prefix, expectedHash] = storedHash.split(":");

  if (prefix !== PASSWORD_PREFIX || !expectedHash) {
    return false;
  }

  const actualHash = scryptSync(password, PASSWORD_SALT, 64);
  const expectedBuffer = Buffer.from(expectedHash, "hex");

  if (actualHash.length !== expectedBuffer.length) {
    return false;
  }

  // We keep the timing-safe comparison here instead of the route so every caller gets the same protection.
  return timingSafeEqual(actualHash, expectedBuffer);
}

// SENIOR NOTE: Authentication code is a terrible place for "temporary demo shortcuts" because those shortcuts tend to survive the demo.
