import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Public liveness endpoint. */
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "rently",
      version: "1.0.0",
      time: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
