import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabasePublicEnv, getSupabaseServiceKey } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Readiness probes verify database reachability but never return secrets or raw provider errors. */
export async function GET() {
  if (!getSupabasePublicEnv() || !getSupabaseServiceKey()) {
    return NextResponse.json(
      { status: "not_ready", checks: { database: "not_configured" } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const admin = createAdminClient();
    const checks = await Promise.all([
      admin.from("tenants").select("id").limit(1),
      admin.from("public_request_rate_limits").select("tenant_id", { count: "exact", head: true }),
      admin.from("ai_assistant_settings").select("tenant_id", { count: "exact", head: true }),
      admin.from("automation_events").select("id", { count: "exact", head: true }),
    ]);
    const failedCheck = checks.find((check) => check.error);
    if (failedCheck?.error) throw failedCheck.error;
    return NextResponse.json(
      { status: "ready", checks: { database: "ok" } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Readiness probe failed", error instanceof Error ? error.message : "Unknown database error");
    return NextResponse.json(
      { status: "not_ready", checks: { database: "unavailable" } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
