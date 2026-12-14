import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Liveness only: this response intentionally reveals no infrastructure configuration. */
export async function GET() {
  return NextResponse.json(
    { status: "ok", application: "elvorago-real-estate", timestamp: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}
