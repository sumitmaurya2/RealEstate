import { NextResponse, type NextRequest } from "next/server";
import { requireTenantMembership } from "@/lib/tenant";
import { hasValidImageSignature, PROPERTY_IMAGE_LIMIT_BYTES, safeImageFileName } from "@/lib/security/file-validation";
import { readBodyLimited, RequestBodyTooLargeError } from "@/lib/security/request-body";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { user, tenant, membership, supabase } = await requireTenantMembership([
    "business_owner",
    "business_admin",
    "manager",
  ]);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!tenant || !membership) return NextResponse.json({ error: "You do not have permission to manage property images in this workspace." }, { status: 403 });

  const { id: propertyId } = await context.params;
  if (!UUID_PATTERN.test(propertyId)) return NextResponse.json({ error: "Invalid property identifier." }, { status: 400 });

  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > PROPERTY_IMAGE_LIMIT_BYTES + 64_000) {
    return NextResponse.json({ error: "The image request is too large. Upload one image of 5 MB or smaller." }, { status: 413 });
  }

  let form: FormData;
  try {
    const body = await readBodyLimited(request, PROPERTY_IMAGE_LIMIT_BYTES + 64_000);
    const boundedRequest = new Request(request.url, { method: "POST", headers: request.headers, body });
    form = await boundedRequest.formData();
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) return NextResponse.json({ error: "The image request is too large." }, { status: 413 });
    return NextResponse.json({ error: "Invalid image upload." }, { status: 400 });
  }

  const candidate = form.get("image");
  if (!(candidate instanceof File)) return NextResponse.json({ error: "Choose an image file to upload." }, { status: 400 });
  if (candidate.size < 16 || candidate.size > PROPERTY_IMAGE_LIMIT_BYTES) {
    return NextResponse.json({ error: "Each property image must be between 16 bytes and 5 MB." }, { status: 413 });
  }

  const contentType = candidate.type;
  const bytes = new Uint8Array(await candidate.arrayBuffer());
  if (!hasValidImageSignature(contentType, bytes)) {
    return NextResponse.json({ error: "The file contents do not match a supported JPG, PNG, WebP or AVIF image." }, { status: 415 });
  }

  const { data: property, error: propertyError } = await supabase
    .from("properties")
    .select("id")
    .eq("tenant_id", tenant.id)
    .eq("id", propertyId)
    .maybeSingle();
  if (propertyError || !property) return NextResponse.json({ error: "Property not found or access denied." }, { status: 404 });

  const safeName = safeImageFileName(candidate.name, contentType);
  const storagePath = `${tenant.id}/${propertyId}/${crypto.randomUUID()}-${safeName}`;
  const file = new File([bytes], safeName, { type: contentType, lastModified: candidate.lastModified });

  const { error: uploadError } = await supabase.storage.from("property-media").upload(storagePath, file, {
    cacheControl: "3600",
    upsert: false,
    contentType,
  });
  if (uploadError) {
    console.error("Property image storage upload failed", uploadError.message);
    return NextResponse.json({ error: "The image could not be stored. Check the workspace storage configuration." }, { status: 503 });
  }

  const [latestImageResult, coverImageResult] = await Promise.all([
    supabase.from("property_images").select("sort_order")
      .eq("tenant_id", tenant.id).eq("property_id", propertyId)
      .order("sort_order", { ascending: false }).limit(1),
    supabase.from("property_images").select("id")
      .eq("tenant_id", tenant.id).eq("property_id", propertyId).eq("is_cover", true).limit(1),
  ]);
  if (latestImageResult.error || coverImageResult.error) {
    await supabase.storage.from("property-media").remove([storagePath]);
    return NextResponse.json({ error: "The image was uploaded but could not be registered." }, { status: 500 });
  }

  const { data: publicUrl } = supabase.storage.from("property-media").getPublicUrl(storagePath);
  const { data: image, error: insertError } = await supabase.from("property_images").insert({
    tenant_id: tenant.id,
    property_id: propertyId,
    image_url: publicUrl.publicUrl,
    storage_path: storagePath,
    alt_text: candidate.name.replace(/\.[^.]+$/, "").slice(0, 160) || "Property image",
    is_cover: (coverImageResult.data?.length || 0) === 0,
    sort_order: (latestImageResult.data?.[0]?.sort_order ?? -1) + 1,
  }).select("id,image_url,storage_path,alt_text,is_cover,sort_order").single();

  if (insertError || !image) {
    await supabase.storage.from("property-media").remove([storagePath]);
    console.error("Property image record insert failed", insertError?.message || "No image row returned");
    return NextResponse.json({ error: "The image was uploaded but could not be attached to the property." }, { status: 500 });
  }

  return NextResponse.json({ image }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
