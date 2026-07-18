/**
 * What this file does:
 * Validates authentication payloads crossing the HTTP boundary.
 * What calls it:
 * src/app/api/auth/login/route.ts.
 * What it calls:
 * Zod schema constructors only.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Validating fields loosely enough that empty strings or malformed emails slip into the auth service.
 */
import { z } from "zod";

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(128),
});

// SENIOR NOTE: Login validation should stay strict so the auth service can assume normalized inputs instead of repeatedly re-checking them.
