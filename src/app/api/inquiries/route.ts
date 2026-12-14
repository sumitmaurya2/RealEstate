import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPublicTenant } from "@/lib/tenant";
import { inquirySchema } from "@/lib/validation/inquiry";
import { isInquiryRateLimited } from "@/lib/security/rate-limit";
import { readTextBodyLimited, RequestBodyTooLargeError } from "@/lib/security/request-body";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REQUEST_BYTES = 16_000;

export async function POST(request: Request) {
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "The enquiry is too large." }, { status: 413 });
  }

  let rawBody: string;
  try {
    rawBody = await readTextBodyLimited(request, MAX_REQUEST_BYTES);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) return NextResponse.json({ error: "The enquiry is too large." }, { status: 413 });
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = inquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Please check the enquiry details." }, { status: 400 });
  }
  // Honeypot field: accept the request without storing spam or consuming a rate-limit bucket.
  if (parsed.data.website) return NextResponse.json({ success: true }, { status: 200 });

  const tenant = await getPublicTenant();
  if (!tenant) return NextResponse.json({ error: "This website is not yet configured to receive enquiries." }, { status: 503 });

  try {
    if (await isInquiryRateLimited(request, tenant.id, parsed.data.phone)) {
      return NextResponse.json({ error: "Too many enquiries were submitted. Please try again later." }, { status: 429 });
    }

    const supabase = await createClient();
    const { error } = await supabase.from("inquiries").insert({
      tenant_id: tenant.id,
      property_id: parsed.data.property_id || null,
      name: parsed.data.name,
      phone: parsed.data.phone,
      email: parsed.data.email || null,
      message: parsed.data.message || null,
      source: "website",
      preferred_visit_at: parsed.data.preferred_visit_at || null,
    });
    if (error) {
      console.error("Enquiry insert failed", error.message);
      return NextResponse.json({ error: "We could not save your enquiry. Please try again." }, { status: 500 });
    }
    return NextResponse.json({ success: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Enquiry service unavailable", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "The enquiry service is temporarily unavailable." }, { status: 503 });
  }
}
