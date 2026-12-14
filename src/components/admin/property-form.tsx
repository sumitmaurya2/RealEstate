import { createProperty, updateProperty } from "@/app/admin/properties/actions";
import type { PropertyRecord } from "@/lib/properties";
import { Button } from "@/components/ui/button";

export function PropertyForm({ property, agents = [] }: { property?: PropertyRecord; agents?: { user_id: string; full_name: string | null; role: string }[] }) {
  const action = property ? updateProperty.bind(null, property.id) : createProperty;
  return (
    <form action={action} className="grid gap-7">
      <section className="grid gap-5 rounded-3xl border border-line bg-white p-6 sm:grid-cols-2 sm:p-8">
        <div className="sm:col-span-2"><h2 className="font-display text-xl font-semibold">Property overview</h2><p className="mt-1 text-sm text-muted">Add the details customers need to understand this listing.</p></div>
        <label className="field-label sm:col-span-2">Property title<input name="title" required minLength={5} maxLength={140} defaultValue={property?.title} className="field-input" placeholder="e.g. Sunlit 3-bedroom apartment" /></label>
        <label className="field-label sm:col-span-2">Description<textarea name="description" rows={5} defaultValue={property?.description || ""} className="field-input resize-y" placeholder="Describe the property and its key features." /></label>
        <label className="field-label">Listing purpose<select name="listing_type" defaultValue={property?.listing_type || "buy"} className="field-input"><option value="buy">For sale</option><option value="rent">For rent</option><option value="lease">For lease</option></select></label>
        <label className="field-label">Category<select name="property_category" defaultValue={property?.property_category || "residential"} className="field-input"><option value="residential">Residential</option><option value="commercial">Commercial</option></select></label>
        <label className="field-label">Property type<input name="property_type" required defaultValue={property?.property_type || "Apartment"} className="field-input" placeholder="Apartment, villa, office..." /></label>
        <label className="field-label">Property code<input name="property_code" defaultValue={property?.property_code || ""} className="field-input" placeholder="Optional internal reference" /></label>
        <label className="field-label">Price<input name="price" type="number" min="0" step="1" defaultValue={property?.price ?? ""} className="field-input" placeholder="Price in INR" /></label>
        <label className="field-label">Currency<select name="currency" defaultValue={property?.currency || "INR"} className="field-input"><option value="INR">INR – Indian Rupee</option><option value="USD">USD – US Dollar</option><option value="AED">AED – UAE Dirham</option><option value="GBP">GBP – Pound Sterling</option></select></label>
      </section>
      <section className="grid gap-5 rounded-3xl border border-line bg-white p-6 sm:grid-cols-2 sm:p-8">
        <div className="sm:col-span-2"><h2 className="font-display text-xl font-semibold">Location and specifications</h2><p className="mt-1 text-sm text-muted">Only the location and specifications you provide will be displayed.</p></div>
        <label className="field-label">Locality<input name="locality" defaultValue={property?.locality || ""} className="field-input" /></label>
        <label className="field-label">City<input name="city" required defaultValue={property?.city || ""} className="field-input" /></label>
        <label className="field-label">State<input name="state" defaultValue={property?.state || ""} className="field-input" /></label>
        <label className="field-label">Country<input name="country" defaultValue={property?.country || "India"} className="field-input" /></label>
        <label className="field-label">Latitude<input name="latitude" type="number" min="-90" max="90" step="any" defaultValue={property?.latitude ?? ""} className="field-input" placeholder="Optional map coordinate" /></label>
        <label className="field-label">Longitude<input name="longitude" type="number" min="-180" max="180" step="any" defaultValue={property?.longitude ?? ""} className="field-input" placeholder="Optional map coordinate" /></label>
        <label className="field-label">Area<input name="area" type="number" min="0" step="any" defaultValue={property?.area ?? ""} className="field-input" /></label>
        <label className="field-label">Area unit<select name="area_unit" defaultValue={property?.area_unit || "sq.ft."} className="field-input"><option>sq.ft.</option><option>sq.m.</option><option>sq.yd.</option><option>acre</option><option>hectare</option></select></label>
        <label className="field-label">Bedrooms<input name="bedrooms" type="number" min="0" defaultValue={property?.bedrooms ?? ""} className="field-input" /></label>
        <label className="field-label">Bathrooms<input name="bathrooms" type="number" min="0" defaultValue={property?.bathrooms ?? ""} className="field-input" /></label>
        <label className="field-label">Floors<input name="floors" type="number" min="0" defaultValue={property?.floors ?? ""} className="field-input" /></label>
        <label className="field-label">Parking spaces<input name="parking_spaces" type="number" min="0" defaultValue={property?.parking_spaces ?? ""} className="field-input" /></label>
        <label className="field-label">Furnishing<select name="furnishing" defaultValue={property?.furnishing || "not_applicable"} className="field-input"><option value="not_applicable">Not specified</option><option value="unfurnished">Unfurnished</option><option value="semi_furnished">Semi-furnished</option><option value="fully_furnished">Fully furnished</option></select></label>
        <label className="field-label">Availability<input name="availability" defaultValue={property?.availability || ""} className="field-input" placeholder="e.g. Immediate" /></label>
        <label className="field-label sm:col-span-2">Amenities <span className="text-xs font-normal text-muted">Separate amenities with commas.</span><input name="amenities" defaultValue={(property as (PropertyRecord & {amenity_names?:string[]})|undefined)?.amenity_names?.join(", ") || ""} className="field-input" placeholder="Lift, balcony, power backup, gym" /></label>
      </section>
      <section className="grid gap-5 rounded-3xl border border-line bg-white p-6 sm:grid-cols-2 sm:p-8">
        <div className="sm:col-span-2"><h2 className="font-display text-xl font-semibold">Publishing</h2></div>
        <label className="field-label">Assigned agent<select name="assigned_to" defaultValue={property?.assigned_to || ""} className="field-input"><option value="">Unassigned</option>{agents.map((agent) => <option value={agent.user_id} key={agent.user_id}>{agent.full_name || agent.user_id.slice(0,8)} · {agent.role.replaceAll("_"," ")}</option>)}</select></label>
        <label className="field-label">Listing status<select name="status" defaultValue={property?.status || "draft"} className="field-input"><option value="draft">Draft</option><option value="available">Available</option><option value="under_negotiation">Under negotiation</option><option value="booked">Booked</option><option value="sold">Sold</option><option value="rented">Rented</option><option value="unavailable">Unavailable</option><option value="archived">Archived</option></select></label>
        <label className="field-label">Visibility<select name="published" defaultValue={property?.is_published ? "true" : "false"} className="field-input"><option value="false">Unpublished</option><option value="true">Publish on website</option></select></label>
        <label className="flex items-center gap-3 text-sm font-medium text-ink sm:col-span-2"><input type="checkbox" name="featured" value="true" defaultChecked={property?.featured || false} className="size-4 accent-ink" />Feature this property on the homepage</label>
      </section>
      <div className="flex flex-wrap items-center justify-end gap-3"><Button href="/admin/properties" variant="secondary">Cancel</Button><Button type="submit" size="lg">{property ? "Save changes" : "Create property"}</Button></div>
    </form>
  );
}
