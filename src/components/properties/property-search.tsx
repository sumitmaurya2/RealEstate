import { Search, SlidersHorizontal } from "lucide-react";

export function PropertySearch({ initial = {}, advanced = false }: { initial?: Record<string, string | undefined>; advanced?: boolean }) {
  return (
    <form action="/properties" method="get" className="grid gap-3 rounded-3xl border border-line bg-white p-4 shadow-card md:grid-cols-2 xl:grid-cols-[1.5fr_1fr_1fr_auto] md:items-end md:p-5">
      <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted md:col-span-2 xl:col-span-1">Location or keyword
        <span className="relative"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" /><input name="q" defaultValue={initial.q} placeholder="City, neighbourhood or keyword" className="field-input pl-11" /></span>
      </label>
      <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">Looking to
        <select name="listingType" defaultValue={initial.listingType || ""} className="field-input"><option value="">Buy or rent</option><option value="buy">Buy</option><option value="rent">Rent</option><option value="lease">Lease</option></select>
      </label>
      <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">Property category
        <select name="propertyCategory" defaultValue={initial.propertyCategory || ""} className="field-input"><option value="">Any category</option><option value="residential">Residential</option><option value="commercial">Commercial</option></select>
      </label>
      {advanced && <>
        <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">Property type<input name="propertyType" defaultValue={initial.propertyType} placeholder="Apartment, villa, office" className="field-input" /></label>
        <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">City<input name="city" defaultValue={initial.city} placeholder="Any city" className="field-input" /></label>
        <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">Minimum price<input name="minPrice" type="number" min="0" defaultValue={initial.minPrice} placeholder="No minimum" className="field-input" /></label>
        <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">Maximum price<input name="maxPrice" type="number" min="0" defaultValue={initial.maxPrice} placeholder="No maximum" className="field-input" /></label>
        <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">Minimum area<input name="minArea" type="number" min="0" defaultValue={initial.minArea} placeholder="Any size" className="field-input" /></label>
        <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">Maximum area<input name="maxArea" type="number" min="0" defaultValue={initial.maxArea} placeholder="Any size" className="field-input" /></label>
        <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">Bedrooms (minimum)<select name="bedrooms" defaultValue={initial.bedrooms || ""} className="field-input"><option value="">Any</option>{[1,2,3,4,5,6].map(value=><option key={value} value={value}>{value}+</option>)}</select></label>
        <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">Bathrooms (minimum)<select name="bathrooms" defaultValue={initial.bathrooms || ""} className="field-input"><option value="">Any</option>{[1,2,3,4,5].map(value=><option key={value} value={value}>{value}+</option>)}</select></label>
        <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">Furnishing<select name="furnishing" defaultValue={initial.furnishing || ""} className="field-input"><option value="">Any</option><option value="unfurnished">Unfurnished</option><option value="semi_furnished">Semi-furnished</option><option value="fully_furnished">Fully furnished</option><option value="not_applicable">Not specified</option></select></label>
        <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">Availability<input name="availability" defaultValue={initial.availability} placeholder="e.g. Immediate" className="field-input" /></label>
      </>}
      <button className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-bold text-white transition hover:bg-ink/90"><SlidersHorizontal size={16} /> Search</button>
    </form>
  );
}
