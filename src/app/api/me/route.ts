import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session-server";
import { verifySessionToken } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** Returns the authenticated user for either a cookie session or a Bearer JWT. */
export async function GET(request: Request) {
  const authorization = request.headers.get("authorization");
  const bearer =
    authorization?.startsWith("Bearer ")
      ? await verifySessionToken(authorization.slice("Bearer ".length).trim())
      : null;

  const user = bearer ?? (await getSession());

  if (!user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { user },
    { headers: { "Cache-Control": "no-store" } },
  );
}
