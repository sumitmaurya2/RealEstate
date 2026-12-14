import Link from "next/link";
import { notFound } from "next/navigation";
import { PropertyForm } from "@/components/admin/property-form";
import { PropertyImageManager } from "@/components/admin/property-image-manager";
import { ArchivePropertyButton } from "@/components/admin/archive-property-button";
import { requireManager } from "@/lib/auth";

export default async function EditPropertyPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{error?:string;saved?:string;created?:string;warning?:string}>}){
  const [{id},{supabase,tenant},query]=await Promise.all([params,requireManager(),searchParams]);
  const {data:property,error}=await supabase.from("properties").select("*,property_images(id,image_url,storage_path,alt_text,is_cover,sort_order),property_amenities(amenities(id,name))").eq("id",id).eq("tenant_id",tenant.id).maybeSingle();
  if(error||!property)notFound();
  property.amenity_names=(property.property_amenities||[]).flatMap((item:{amenities:{name:string}|null})=>item.amenities?[item.amenities.name]:[]);
  const {data:members}=await supabase.from("tenant_memberships").select("user_id,role").eq("tenant_id",tenant.id).eq("is_active",true);
  const memberIds=(members||[]).map((member:{user_id:string})=>member.user_id);
  const {data:profiles}=memberIds.length?await supabase.from("profiles").select("id,full_name").in("id",memberIds):{data:[] as {id:string;full_name:string|null}[]};
  const profileMap=new Map((profiles||[]).map((profile:{id:string;full_name:string|null})=>[profile.id,profile.full_name]));
  const agents=(members||[]).map((member:{user_id:string;role:string})=>({user_id:member.user_id,role:member.role,full_name:profileMap.get(member.user_id)||null}));
  return <div><Link href="/admin/properties" className="text-sm font-semibold text-muted hover:text-ink">← Back to properties</Link><div className="mt-4 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Property editor</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Edit property</h1><p className="mt-2 text-sm text-muted">{property.title}</p></div><div className="flex items-center gap-3">{property.is_published&&<Link href={`/properties/${property.slug}`} target="_blank" className="text-sm font-semibold text-ink underline underline-offset-4">View public listing ↗</Link>}<ArchivePropertyButton propertyId={property.id}/></div></div>
    {query.error&&<p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{query.error}</p>}{query.saved&&<p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Property details saved.</p>}{query.created&&<p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Property created. Add photos below and publish when ready.</p>}{query.warning&&<p role="alert" className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Property details saved, but amenities need attention: {query.warning}</p>}
    <div className="mt-7"><PropertyForm property={property} agents={agents}/></div><div className="mt-7"><PropertyImageManager tenantId={tenant.id} propertyId={property.id} initialImages={property.property_images||[]}/></div>
  </div>;
}
