/**
 * What this file does:
 * Validates user administration payloads.
 * What calls it:
 * src/app/api/users/route.ts.
 * What it calls:
 * Zod enums and object parsing only.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Letting clients send arbitrary role strings and depending on database errors as the validator.
 */
import { z } from "zod";

export const updateUserRoleSchema = z.object({
  userId: z.string().cuid(),
  role: z.enum(["ADMIN", "ANALYST", "INGESTOR", "VIEWER"]),
});

// SENIOR NOTE: Admin endpoints deserve the strictest validation because a single bad write can lock real operators out of the product.
