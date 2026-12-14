import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BedDouble, Bath, Ruler, MapPin } from "lucide-react";
import type { PropertyRecord } from "@/lib/properties";
import { formatArea, formatCurrency, titleCase } from "@/lib/utils";

export function PropertyCard({ property }: { property: PropertyRecord }) {
  const image = [...(property.property_images || [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order)[0]?.image_url;
  return (
    <article className="group overflow-hidden rounded-3xl border border-line bg-white transition duration-300 hover:-translate-y-1 hover:shadow-card">
      <Link href={`/properties/${property.slug}`} className="relative block aspect-[1.36/1] overflow-hidden bg-sand">
        {image ? <Image src={image} alt={property.title} fill sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw" className="object-cover transition duration-700 group-hover:scale-105" /> : <div className="flex h-full items-center justify-center text-muted"><span className="text-sm">Property image not added</span></div>}
        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink">For {titleCase(property.listing_type)}</span>
        {property.featured && <span className="absolute right-4 top-4 rounded-full bg-gold px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink">Featured</span>}
      </Link>
      <div className="p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">{property.property_type}</p>
        <h3 className="mt-2 line-clamp-1 font-display text-xl font-semibold text-ink"><Link href={`/properties/${property.slug}`} className="hover:text-gold-dark">{property.title}</Link></h3>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted"><MapPin size={14} />{[property.locality, property.city].filter(Boolean).join(", ")}</p>
        <p className="mt-5 font-display text-2xl font-semibold tracking-tight text-ink">{formatCurrency(property.price, property.currency)}</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4 text-xs font-medium text-muted">
          {property.bedrooms !== null && <span className="inline-flex items-center gap-1.5"><BedDouble size={15} />{property.bedrooms} beds</span>}
          {property.bathrooms !== null && <span className="inline-flex items-center gap-1.5"><Bath size={15} />{property.bathrooms} baths</span>}
          {property.area !== null && <span className="inline-flex items-center gap-1.5"><Ruler size={15} />{formatArea(property.area, property.area_unit)}</span>}
          <span className="ml-auto inline-flex items-center gap-1 font-bold text-ink">View <ArrowUpRight size={14} /></span>
        </div>
      </div>
    </article>
  );
}
