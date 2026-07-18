import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { AppError } from "@/lib/http/app-error";
import { jsonError, jsonSuccess } from "@/lib/http/api-response";
import { loginSchema } from "@/lib/validation/auth-schemas";
import { loginUser } from "@/services/auth-service";

export async function POST(request: Request) {
  try {
    const payload = loginSchema.parse(await request.json());
    const result = await loginUser(payload);
    const response = jsonSuccess({
      user: result.user,
    });

    response.cookies.set(SESSION_COOKIE_NAME, result.sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      expires: result.expiresAt,
      path: "/",
    });

    return response;
  } catch (error) {
    if (error instanceof ZodError) {
      return jsonError(400, "INVALID_INPUT", "Login payload is invalid.", {
        issues: error.issues,
      });
    }

    if (error instanceof AppError) {
      return jsonError(error.status, error.code, error.message, error.details);
    }

    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message:
            error instanceof Error ? error.message : "Unexpected server failure.",
        },
      },
      { status: 500 },
    );
  }
}
