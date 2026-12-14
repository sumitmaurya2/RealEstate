import type { MetadataRoute } from "next";
import { getCurrentSiteUrl } from "@/lib/site-url";
import { getPublicTenant } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";

export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const base=await getCurrentSiteUrl();const staticPaths=["","/properties","/about","/team","/services","/locations","/testimonials","/faqs","/contact","/privacy","/terms"];
  const entries:MetadataRoute.Sitemap=staticPaths.map(path=>({url:`${base}${path}`,lastModified:new Date(),changeFrequency:path==="/properties"?"daily":"monthly",priority:path===""?1:path==="/properties"?0.9:0.5}));
  const tenant=await getPublicTenant();
  if(tenant){try{const supabase=await createClient();const {data}=await supabase.from("properties").select("slug,updated_at").eq("tenant_id",tenant.id).eq("is_published",true).eq("status","available");for(const property of data||[])entries.push({url:`${base}/properties/${property.slug}`,lastModified:new Date(property.updated_at),changeFrequency:"weekly",priority:0.7});}catch(error){console.error("Sitemap property lookup failed",error);}}
  return entries;
}
