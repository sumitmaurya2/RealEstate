import Link from "next/link";
import { Plus, Search, SlidersHorizontal } from "lucide-react";
import { requireManager } from "@/lib/auth";
import { formatCurrency, titleCase } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const PAGE_SIZE = 25;

export default async function AdminPropertiesPage({searchParams}:{searchParams:Promise<{q?:string;status?:string;page?:string}>}){
  const [{supabase,tenant},params]=await Promise.all([requireManager(),searchParams]);
  const requestedPage = Number(params.page || "1");
  const page = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage)) : 1;
  let query=supabase.from("properties").select("id,title,property_code,city,status,listing_type,price,currency,is_published,created_at", {count:"exact"}).eq("tenant_id",tenant.id).order("created_at",{ascending:false}).range((page-1)*PAGE_SIZE,page*PAGE_SIZE-1);
  if(params.q){const term=params.q.replace(/[(),]/g," ").slice(0,80);query=query.or(`title.ilike.%${term}%,city.ilike.%${term}%,property_code.ilike.%${term}%`);}
  if(params.status)query=query.eq("status",params.status);
  const {data:properties,error,count}=await query;
  const pageCount=Math.max(1,Math.ceil((count||0)/PAGE_SIZE));
  const pageQuery=new URLSearchParams();if(params.q)pageQuery.set("q",params.q);if(params.status)pageQuery.set("status",params.status);
  return <div><div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Property management</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">All properties</h1><p className="mt-2 text-sm text-muted">Manage listing details and website visibility.</p></div><Button href="/admin/properties/new"><Plus size={16}/>Add property</Button></div>
    <form className="mt-8 flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:flex-row" method="get"><label className="relative flex-1"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"/><input name="q" defaultValue={params.q} placeholder="Search title, city or property ID" className="field-input pl-10"/></label><select name="status" defaultValue={params.status||""} className="field-input sm:max-w-[200px]"><option value="">All statuses</option>{["draft","available","under_negotiation","booked","sold","rented","unavailable","archived"].map(status=><option value={status} key={status}>{titleCase(status)}</option>)}</select><button className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-white"><SlidersHorizontal size={15}/>Filter</button></form>
    <div className="mt-5 overflow-hidden rounded-3xl border border-line bg-white">{error?<div className="p-8 text-sm text-red-600">Unable to load properties: {error.message}</div>:properties?.length?<div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-sand text-xs uppercase tracking-wider text-muted"><tr><th className="px-6 py-4 font-bold">Property</th><th className="px-4 py-4 font-bold">Purpose</th><th className="px-4 py-4 font-bold">Price</th><th className="px-4 py-4 font-bold">Status</th><th className="px-4 py-4 font-bold">Website</th><th className="px-6 py-4 text-right font-bold">Action</th></tr></thead><tbody className="divide-y divide-line">{properties.map(property=><tr key={property.id} className="hover:bg-[#fcfcfa]"><td className="px-6 py-4"><p className="font-semibold text-ink">{property.title}</p><p className="mt-1 text-xs text-muted">{property.property_code||property.id.slice(0,8)} · {property.city}</p></td><td className="px-4 py-4 text-muted">{titleCase(property.listing_type)}</td><td className="px-4 py-4 font-semibold text-ink">{formatCurrency(property.price,property.currency)}</td><td className="px-4 py-4"><span className="rounded-full bg-sand px-3 py-1.5 text-xs font-semibold text-ink">{titleCase(property.status)}</span></td><td className="px-4 py-4"><span className={`text-xs font-semibold ${property.is_published?"text-emerald-700":"text-muted"}`}>{property.is_published?"Published":"Unpublished"}</span></td><td className="px-6 py-4 text-right"><Link href={`/admin/properties/${property.id}`} className="text-sm font-bold text-ink underline underline-offset-4">Edit</Link></td></tr>)}</tbody></table></div>:<div className="px-6 py-16 text-center"><h2 className="font-display text-xl font-semibold text-ink">No properties yet</h2><p className="mt-2 text-sm text-muted">Add your first property to begin building the public listings page.</p><Button href="/admin/properties/new" className="mt-6"><Plus size={16}/>Add first property</Button></div>}</div>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-muted">{count||0} properties · Page {page} of {pageCount}</p>
      <nav aria-label="Property pages" className="flex items-center gap-2">
        {page>1&&<Link href={`/admin/properties?${pageQuery.toString()}${pageQuery.size?"&":""}page=${page-1}`} className="rounded-full border border-line px-4 py-2 text-xs font-semibold text-ink">Previous</Link>}
        {page<pageCount&&<Link href={`/admin/properties?${pageQuery.toString()}${pageQuery.size?"&":""}page=${page+1}`} className="rounded-full border border-line px-4 py-2 text-xs font-semibold text-ink">Next</Link>}
      </nav>
    </div>
  </div>;
}
