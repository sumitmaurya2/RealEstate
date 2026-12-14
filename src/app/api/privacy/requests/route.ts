import { NextResponse } from "next/server";
import { getPublicTenant } from "@/lib/tenant";
import { createAdminClient } from "@/lib/supabase/admin";
import { readTextBodyLimited, RequestBodyTooLargeError } from "@/lib/security/request-body";
import { isPrivacyRequestRateLimited } from "@/lib/security/rate-limit";
import { privacyRequestSchema } from "@/lib/validation/privacy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_REQUEST_BYTES = 8_000;

export async function POST(request: Request) {
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "The privacy request is too large." }, { status: 413, headers: { "Cache-Control": "no-store" } });
  }

  let rawBody: string;
  try {
    rawBody = await readTextBodyLimited(request, MAX_REQUEST_BYTES);
  } catch (error) {
    const status = error instanceof RequestBodyTooLargeError ? 413 : 400;
    return NextResponse.json({ error: status === 413 ? "The privacy request is too large." : "Invalid request body." }, { status, headers: { "Cache-Control": "no-store" } });
  }

  let body: unknown;
  try { body = JSON.parse(rawBody); }
  catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400, headers: { "Cache-Control": "no-store" } }); }

  const parsed = privacyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Check the privacy request details." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  if (parsed.data.website) return NextResponse.json({ success: true }, { status: 200, headers: { "Cache-Control": "no-store" } });

  const tenant = await getPublicTenant();
  if (!tenant) return NextResponse.json({ error: "This website is not configured to receive privacy requests." }, { status: 503, headers: { "Cache-Control": "no-store" } });

  try {
    if (await isPrivacyRequestRateLimited(request, tenant.id, parsed.data.email)) {
      return NextResponse.json({ error: "Too many requests were submitted. Please try again later." }, { status: 429, headers: { "Cache-Control": "no-store" } });
    }
    const admin = createAdminClient();
    const { error } = await admin.from("privacy_requests").insert({
      tenant_id: tenant.id,
      requester_name: parsed.data.name,
      requester_email: parsed.data.email.toLowerCase(),
      request_type: parsed.data.request_type,
      details: parsed.data.details,
      consent_at: new Date().toISOString(),
    });
    if (error) {
      console.error("Privacy request insert failed", error.message);
      return NextResponse.json({ error: "We could not register your privacy request. Please try again or contact the business." }, { status: 500, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({ success: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Privacy request service unavailable", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "The privacy request service is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
