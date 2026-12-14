import { createClient } from "@/lib/supabase/server";
import { getPublicTenant } from "@/lib/tenant";

export type PropertyRecord = {
  id: string;
  tenant_id: string;
  slug: string;
  property_code: string | null;
  title: string;
  description: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  listing_type: "buy" | "rent" | "lease";
  property_category: "residential" | "commercial";
  property_type: string;
  status: string;
  price: number | null;
  currency: string;
  locality: string | null;
  city: string;
  state: string | null;
  country: string;
  latitude?: number | null;
  longitude?: number | null;
  area: number | null;
  area_unit: string;
  bedrooms: number | null;
  bathrooms: number | null;
  floors: number | null;
  furnishing: string | null;
  parking_spaces: number | null;
  availability: string | null;
  featured: boolean;
  is_published: boolean;
  assigned_to: string | null;
  amenity_names?: string[];
  published_at: string | null;
  property_images?: { id: string; image_url: string; alt_text: string | null; is_cover: boolean; sort_order: number }[];
};

export type PropertyFilters = {
  q?: string;
  listingType?: string;
  propertyCategory?: string;
  propertyType?: string;
  city?: string;
  minPrice?: string;
  maxPrice?: string;
  minArea?: string;
  maxArea?: string;
  bedrooms?: string;
  bathrooms?: string;
  furnishing?: string;
  availability?: string;
  sort?: string;
  page?: number;
};

const PAGE_SIZE = 12;

export async function getProperties(filters: PropertyFilters = {}) {
  const tenant = await getPublicTenant();
  if (!tenant) return { properties: [] as PropertyRecord[], count: 0, page: 1, pageCount: 0 };

  const supabase = await createClient();
  let query = supabase
    .from("properties")
    .select("*,property_images(id,image_url,alt_text,is_cover,sort_order)", { count: "exact" })
    .eq("tenant_id", tenant.id)
    .eq("is_published", true)
    .eq("status", "available");

  if (filters.q) { const term = filters.q.replace(/[(),]/g, " ").slice(0, 80); query = query.or(`title.ilike.%${term}%,city.ilike.%${term}%,locality.ilike.%${term}%`); }
  if (filters.listingType && ["buy", "rent", "lease"].includes(filters.listingType)) query = query.eq("listing_type", filters.listingType);
  if (filters.propertyCategory && ["residential", "commercial"].includes(filters.propertyCategory)) query = query.eq("property_category", filters.propertyCategory);
  if (filters.propertyType) query = query.ilike("property_type", filters.propertyType);
  if (filters.city) query = query.ilike("city", `%${filters.city}%`);
  if (filters.minPrice && Number.isFinite(Number(filters.minPrice))) query = query.gte("price", Number(filters.minPrice));
  if (filters.maxPrice && Number.isFinite(Number(filters.maxPrice))) query = query.lte("price", Number(filters.maxPrice));
  if (filters.minArea && Number.isFinite(Number(filters.minArea))) query = query.gte("area", Number(filters.minArea));
  if (filters.maxArea && Number.isFinite(Number(filters.maxArea))) query = query.lte("area", Number(filters.maxArea));
  if (filters.bedrooms && Number.isFinite(Number(filters.bedrooms))) query = query.gte("bedrooms", Number(filters.bedrooms));
  if (filters.bathrooms && Number.isFinite(Number(filters.bathrooms))) query = query.gte("bathrooms", Number(filters.bathrooms));
  if (filters.furnishing && ["unfurnished", "semi_furnished", "fully_furnished", "not_applicable"].includes(filters.furnishing)) query = query.eq("furnishing", filters.furnishing);
  if (filters.availability) query = query.ilike("availability", `%${filters.availability.replace(/[%,]/g, "").slice(0, 80)}%`);

  switch (filters.sort) {
    case "price_low": query = query.order("price", { ascending: true, nullsFirst: false }); break;
    case "price_high": query = query.order("price", { ascending: false, nullsFirst: false }); break;
    case "newest": query = query.order("published_at", { ascending: false }); break;
    default: query = query.order("featured", { ascending: false }).order("created_at", { ascending: false });
  }

  const requestedPage = Number(filters.page ?? 1);
  const page = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage)) : 1;
  const from = (page - 1) * PAGE_SIZE;
  const { data, count, error } = await query.range(from, from + PAGE_SIZE - 1);
  if (error) {
    console.error("Property search failed", error.message);
    return { properties: [] as PropertyRecord[], count: 0, page, pageCount: 0 };
  }
  const total = count || 0;
  return { properties: (data || []) as PropertyRecord[], count: total, page, pageCount: Math.ceil(total / PAGE_SIZE) };
}

export async function getFeaturedProperties(limit = 3) {
  const tenant = await getPublicTenant();
  if (!tenant) return [] as PropertyRecord[];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("properties")
    .select("*,property_images(id,image_url,alt_text,is_cover,sort_order)")
    .eq("tenant_id", tenant.id)
    .eq("is_published", true)
    .eq("status", "available")
    .eq("featured", true)
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("Featured property query failed", error.message);
    return [] as PropertyRecord[];
  }
  return (data || []) as PropertyRecord[];
}

export async function getPropertyBySlug(slug: string) {
  const tenant = await getPublicTenant();
  if (!tenant) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("properties")
    .select("*,property_images(id,image_url,alt_text,is_cover,sort_order),property_amenities(amenities(id,name))")
    .eq("tenant_id", tenant.id)
    .eq("slug", slug)
    .eq("is_published", true)
    .eq("status", "available")
    .maybeSingle();
  if (error) {
    console.error("Property detail query failed", error.message);
    return null;
  }
  return data as (PropertyRecord & { property_amenities?: { amenities: { id: string; name: string } | null }[] }) | null;
}
