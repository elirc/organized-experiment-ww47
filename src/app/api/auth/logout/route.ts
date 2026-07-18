import { SESSION_COOKIE_NAME, getRequestSession } from "@/lib/auth/session";
import { jsonSuccess } from "@/lib/http/api-response";
import { logoutUser } from "@/services/auth-service";

export async function POST(request: Request) {
  const session = await getRequestSession(request);
  const sessionToken = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`))
    ?.split("=")[1];

  await logoutUser(sessionToken, session?.userId);

  const response = jsonSuccess({
    signedOut: true,
  });

  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: new Date(0),
    path: "/",
  });

  return response;
}
