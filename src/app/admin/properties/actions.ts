"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { propertySchema } from "@/lib/validation/property";

function slugify(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 110) || "property";
}


async function syncPropertyAmenities(supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>, tenantId: string, propertyId: string, rawValue: FormDataEntryValue | null) {
  const names = [...new Set(String(rawValue || "").split(",").map((item) => item.trim()).filter(Boolean).map((item) => item.slice(0, 80)))].slice(0, 30);
  const { error: clearError } = await supabase.from("property_amenities").delete().eq("tenant_id", tenantId).eq("property_id", propertyId);
  if (clearError) return clearError;
  if (!names.length) return null;
  const { data: amenities, error: amenityError } = await supabase.from("amenities").upsert(
    names.map((name) => ({ tenant_id: tenantId, name })), { onConflict: "tenant_id,name" },
  ).select("id,name");
  if (amenityError || !amenities) return amenityError || new Error("Unable to save amenities");
  const { error: relationError } = await supabase.from("property_amenities").insert(
    amenities.map((amenity: { id: string }) => ({ tenant_id: tenantId, property_id: propertyId, amenity_id: amenity.id })),
  );
  return relationError;
}

function readPropertyForm(formData: FormData) {
  return propertySchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    property_code: formData.get("property_code"),
    listing_type: formData.get("listing_type"),
    property_category: formData.get("property_category"),
    property_type: formData.get("property_type"),
    status: formData.get("status"),
    price: formData.get("price"),
    currency: formData.get("currency"),
    locality: formData.get("locality"),
    city: formData.get("city"),
    state: formData.get("state"),
    country: formData.get("country"),
    latitude: formData.get("latitude"),
    longitude: formData.get("longitude"),
    area: formData.get("area"),
    area_unit: formData.get("area_unit"),
    bedrooms: formData.get("bedrooms"),
    bathrooms: formData.get("bathrooms"),
    floors: formData.get("floors"),
    furnishing: formData.get("furnishing"),
    parking_spaces: formData.get("parking_spaces"),
    availability: formData.get("availability"),
    featured: formData.get("featured") === "true",
    published: formData.get("published") === "true",
    assigned_to: formData.get("assigned_to") || "",
  });
}

export async function createProperty(formData: FormData) {
  const { supabase, user, tenant } = await requireManager();
  const parsed = readPropertyForm(formData);
  if (!parsed.success) redirect(`/admin/properties/new?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid property details")}`);
  const { published, ...values } = parsed.data;
  if (values.assigned_to) {
    const { data: member } = await supabase.from("tenant_memberships").select("user_id").eq("tenant_id", tenant.id).eq("user_id", values.assigned_to).eq("is_active", true).maybeSingle();
    if (!member) redirect("/admin/properties/new?error=Choose+an+active+workspace+member");
  }
  const slug = `${slugify(values.title)}-${crypto.randomUUID().slice(0, 6)}`;
  const { data, error } = await supabase.from("properties").insert({
    ...values,
    property_code: values.property_code || null,
    assigned_to: values.assigned_to || null,
    tenant_id: tenant.id,
    slug,
    is_published: published && values.status === "available",
    published_at: published && values.status === "available" ? new Date().toISOString() : null,
    created_by: user.id,
  }).select("id").single();
  if (error || !data) redirect(`/admin/properties/new?error=${encodeURIComponent(error?.message || "Could not create property")}`);
  const amenityError = await syncPropertyAmenities(supabase, tenant.id, data.id, formData.get("amenities"));
  revalidatePath("/");
  revalidatePath("/properties");
  redirect(`/admin/properties/${data.id}?created=1${amenityError ? `&warning=${encodeURIComponent(amenityError.message)}` : ""}`);
}

export async function updateProperty(propertyId: string, formData: FormData) {
  const { supabase, tenant } = await requireManager();
  const parsed = readPropertyForm(formData);
  if (!parsed.success) redirect(`/admin/properties/${propertyId}?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid property details")}`);
  const { published, ...values } = parsed.data;
  if (values.assigned_to) {
    const { data: member } = await supabase.from("tenant_memberships").select("user_id").eq("tenant_id", tenant.id).eq("user_id", values.assigned_to).eq("is_active", true).maybeSingle();
    if (!member) redirect(`/admin/properties/${propertyId}?error=Choose+an+active+workspace+member`);
  }
  const { data: existing } = await supabase.from("properties").select("published_at").eq("id", propertyId).eq("tenant_id", tenant.id).maybeSingle();
  const shouldPublish = published && values.status === "available";
  const { data: updated, error } = await supabase.from("properties").update({
    ...values,
    property_code: values.property_code || null,
    assigned_to: values.assigned_to || null,
    is_published: shouldPublish,
    published_at: shouldPublish ? existing?.published_at || new Date().toISOString() : null,
  }).eq("id", propertyId).eq("tenant_id", tenant.id).select("slug").single();
  if (error || !updated) redirect(`/admin/properties/${propertyId}?error=${encodeURIComponent(error?.message || "Unable to update property")}`);
  const amenityError = await syncPropertyAmenities(supabase, tenant.id, propertyId, formData.get("amenities"));
  revalidatePath("/");
  revalidatePath("/properties");
  revalidatePath(`/properties/${updated.slug}`);
  redirect(`/admin/properties/${propertyId}?saved=1${amenityError ? `&warning=${encodeURIComponent(amenityError.message)}` : ""}`);
}

export async function archiveProperty(propertyId: string) {
  const { supabase, tenant } = await requireManager();
  const { error } = await supabase.from("properties").update({ status: "archived", is_published: false, published_at: null }).eq("id", propertyId).eq("tenant_id", tenant.id);
  if (error) throw new Error("Unable to archive this property.");
  revalidatePath("/");
  revalidatePath("/properties");
  revalidatePath("/admin/properties");
}
