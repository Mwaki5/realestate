import { NextResponse } from "next/server";
import { verifyCredentials } from "@/lib/auth/credentials";
import {
  clearFailures,
  registerFailure,
  retryAfterMs,
} from "@/lib/auth/rate-limit";
import {
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
} from "@/lib/auth/session";
import { credentialsSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

function clientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}

/**
 * JSON login for non-browser clients.
 *
 * Returns a Bearer JWT that can be sent to protected `/api/*` routes. Browser
 * sessions use the httpOnly cookie set by the server action instead.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const parsed = credentialsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid credentials payload.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 422 },
    );
  }

  const { email, password } = parsed.data;
  const key = `${clientIp(request)}|${email}`;

  const retryAfter = retryAfterMs(key);
  if (retryAfter > 0) {
    const seconds = Math.ceil(retryAfter / 1000);
    return NextResponse.json(
      { error: "Too many sign-in attempts. Try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(seconds),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const result = await verifyCredentials(email, password);
  if (!result) {
    registerFailure(key);
    return NextResponse.json(
      { error: "Incorrect email or password." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  clearFailures(key);
  if (result.status === "pending") {
    return NextResponse.json(
      { error: "Your registration is awaiting super-admin approval." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (result.status === "rejected") {
    return NextResponse.json(
      {
        error:
          "Your owner account is not approved or has been suspended. Contact support.",
      },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const token = await signSessionToken(result.user);

  return NextResponse.json(
    {
      token,
      tokenType: "Bearer",
      expiresIn: SESSION_MAX_AGE_SECONDS,
      user: result.user,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
