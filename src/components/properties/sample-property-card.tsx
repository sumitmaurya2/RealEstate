import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { SAMPLE_PROPERTIES } from "@/lib/sample-properties";

type SampleProperty = (typeof SAMPLE_PROPERTIES)[number];

export function SamplePropertyCard({ property, showBrowseLink = false }: { property: SampleProperty; showBrowseLink?: boolean }) {
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-white">
      <div className="relative aspect-[1.36/1] overflow-hidden bg-sand">
        <Image src={property.image} alt={property.alt} fill sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw" className="object-cover" />
        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink">Sample listing</span>
      </div>
      <div className="p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">{property.type}</p>
        <h3 className="mt-2 font-display text-xl font-semibold text-ink">{property.title}</h3>
        <p className="mt-2 text-sm text-muted">{property.location}</p>
        <p className="mt-5 font-display text-2xl font-semibold tracking-tight text-ink">{property.price}</p>
        {showBrowseLink && <Link href="/properties" className="mt-5 inline-flex items-center gap-1 border-t border-line pt-4 text-xs font-bold text-ink hover:text-gold-dark">Browse real listings <ArrowUpRight size={14} /></Link>}
      </div>
    </article>
  );
}
