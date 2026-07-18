/**
 * What this file does:
 * Wraps route handlers with consistent session lookup, permission checks, and error handling.
 * What calls it:
 * Route handlers under the src/app/api route tree.
 * What it calls:
 * src/lib/auth/session.ts for session resolution, src/lib/auth/permissions.ts for authorization, and src/lib/http/api-response.ts for responses.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Returning slightly different auth failures from every route and making client behavior impossible to reason about.
 */
import { ZodError } from "zod";
import type { Permission } from "@/types/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getRequestSession } from "@/lib/auth/session";
import { AppError } from "@/lib/http/app-error";
import { jsonError } from "@/lib/http/api-response";

type GuardedRouteHandler = (context: {
  request: Request;
  session: NonNullable<Awaited<ReturnType<typeof getRequestSession>>>;
}) => Promise<Response>;

type CreateRouteOptions = {
  permission?: Permission;
};

export function withRouteGuard(
  options: CreateRouteOptions,
  handler: GuardedRouteHandler,
) {
  return async function guardedRoute(request: Request) {
    try {
      const session = await getRequestSession(request);

      if (!session) {
        return jsonError(401, "UNAUTHENTICATED", "A valid session is required.");
      }

      if (options.permission && !hasPermission(session.role, options.permission)) {
        return jsonError(
          403,
          "FORBIDDEN",
          `Role ${session.role} cannot perform this action.`,
        );
      }

      return await handler({
        request,
        session,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return jsonError(400, "INVALID_INPUT", "Request validation failed.", {
          issues: error.issues,
        });
      }

      if (error instanceof AppError) {
        return jsonError(error.status, error.code, error.message, error.details);
      }

      return jsonError(
        500,
        "INTERNAL_SERVER_ERROR",
        error instanceof Error ? error.message : "Unexpected server failure.",
      );
    }
  };
}

// SENIOR NOTE: Central wrappers like this are where security bugs either get prevented everywhere or shipped everywhere.
