import Link from "next/link";
import { PropertyCard } from "@/components/properties/property-card";
import { PropertySearch } from "@/components/properties/property-search";
import { SamplePropertyCard } from "@/components/properties/sample-property-card";
import { getProperties, type PropertyFilters } from "@/lib/properties";
import { SAMPLE_PROPERTIES } from "@/lib/sample-properties";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() { return buildMetadata("Properties", "Browse currently available property listings."); }

type Search = Record<string, string | string[] | undefined>;
function getString(value: string | string[] | undefined) { return typeof value === "string" ? value : ""; }

export default async function PropertiesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const filters: PropertyFilters = {
    q: getString(params.q), listingType: getString(params.listingType), propertyCategory: getString(params.propertyCategory),
    propertyType: getString(params.propertyType), city: getString(params.city), minPrice: getString(params.minPrice),
    maxPrice: getString(params.maxPrice), minArea: getString(params.minArea), maxArea: getString(params.maxArea),
    bedrooms: getString(params.bedrooms), bathrooms: getString(params.bathrooms), furnishing: getString(params.furnishing), availability: getString(params.availability), sort: getString(params.sort), page: Number(getString(params.page) || 1),
  };
  const { properties, count, page, pageCount } = await getProperties(filters);
  const hasActiveFilters = [
    filters.q, filters.listingType, filters.propertyCategory, filters.propertyType, filters.city,
    filters.minPrice, filters.maxPrice, filters.minArea, filters.maxArea, filters.bedrooms,
    filters.bathrooms, filters.furnishing, filters.availability,
  ].some(Boolean);
  const showingSamples = count === 0 && !hasActiveFilters;
  const queryParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (typeof value === "string" && key !== "page") queryParams.set(key, value);
  const queryString = queryParams.toString();
  return (
    <>
      <section className="bg-sand py-16 sm:py-20"><div className="container-shell"><p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-dark">Find your fit</p><h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">Explore properties</h1><p className="mt-4 max-w-2xl text-base leading-7 text-muted">Search listings published by this business. Details shown are based on the information provided for each property.</p><div className="mt-9"><PropertySearch advanced initial={{q:filters.q,listingType:filters.listingType,propertyCategory:filters.propertyCategory,propertyType:filters.propertyType,city:filters.city,minPrice:filters.minPrice,maxPrice:filters.maxPrice,minArea:filters.minArea,maxArea:filters.maxArea,bedrooms:filters.bedrooms,bathrooms:filters.bathrooms,furnishing:filters.furnishing,availability:filters.availability}} /></div></div></section>
      <section className="section-pad"><div className="container-shell"><div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><p className="text-sm text-muted"><strong className="text-ink">{showingSamples ? SAMPLE_PROPERTIES.length : count}</strong> {showingSamples ? "sample properties shown" : count === 1 ? "property found" : "properties found"}</p><form method="get" action="/properties" className="flex items-center gap-2">{Object.entries(params).filter(([key])=>key!=="sort"&&key!=="page").map(([key,value])=>typeof value==="string"?<input key={key} type="hidden" name={key} value={value}/>:null)}<label htmlFor="sort" className="text-xs font-semibold text-muted">Sort by</label><select id="sort" name="sort" defaultValue={filters.sort||"newest"} className="field-input h-10 min-w-[160px]"><option value="newest">Newest first</option><option value="price_low">Price: low to high</option><option value="price_high">Price: high to low</option></select><button className="rounded-full border border-line px-4 py-2 text-xs font-semibold text-ink">Apply</button></form></div>
        {properties.length ? <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{properties.map(property=><PropertyCard key={property.id} property={property}/>)}</div> : showingSamples ? <><p className="mb-6 rounded-2xl border border-gold/30 bg-gold/10 px-5 py-3 text-sm text-ink">Demo content — these examples are for preview only and are not available listings.</p><div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{SAMPLE_PROPERTIES.map(property=><SamplePropertyCard key={property.title} property={property}/>)}</div></> : <div className="rounded-3xl border border-dashed border-line bg-white px-6 py-16 text-center"><h2 className="font-display text-2xl font-semibold text-ink">No matching properties</h2><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">Try changing your search or removing some filters. Only published and available listings appear here.</p><Link href="/properties" className="mt-6 inline-flex rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white">Clear all filters</Link></div>}
        {pageCount>1&&<nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-2">{page>1&&<Link href={`/properties?${queryString}${queryString?"&":""}page=${page-1}`} className="rounded-full border border-line px-4 py-2 text-sm font-semibold">Previous</Link>}<span className="px-3 text-sm text-muted">Page {page} of {pageCount}</span>{page<pageCount&&<Link href={`/properties?${queryString}${queryString?"&":""}page=${page+1}`} className="rounded-full border border-line px-4 py-2 text-sm font-semibold">Next</Link>}</nav>}
      </div></section>
    </>
  );
}
