import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createLead } from "@/app/admin/leads/actions";
import { Button } from "@/components/ui/button";

export default async function NewLeadPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [{ supabase, tenant, membership }, params] = await Promise.all([requireAdmin(), searchParams]);
  const canAssign = ["business_owner", "business_admin", "manager"].includes(membership.role);
  const [{ data: team }, { data: properties }, { data: sources }] = await Promise.all([
    canAssign ? supabase.from("tenant_memberships").select("user_id,role,profiles(full_name)").eq("tenant_id", tenant.id).eq("is_active", true) : Promise.resolve({ data: [] as { user_id: string; role: string; profiles: { full_name: string | null }[] }[] }),
    supabase.from("properties").select("id,title,city,property_code").eq("tenant_id", tenant.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("lead_sources").select("source_key,label").eq("tenant_id", tenant.id).eq("is_active", true).order("sort_order"),
  ]);
  return <div className="max-w-4xl"><Link href="/admin/leads" className="text-sm font-semibold text-muted hover:text-ink">← Back to leads</Link><h1 className="mt-4 font-display text-3xl font-semibold text-ink">Add lead</h1><p className="mt-2 text-sm text-muted">Capture a customer enquiry and record their property requirements.</p>
    {params.error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{params.error}</p>}
    <form action={createLead} className="mt-7 grid gap-5 rounded-3xl border border-line bg-white p-6 sm:grid-cols-2">
      <label className="field-label">Customer name<input className="field-input" name="name" required minLength={2} maxLength={120} /></label>
      <label className="field-label">Phone number<input className="field-input" name="phone" required type="tel" minLength={7} maxLength={30} /></label>
      <label className="field-label">Email address<input className="field-input" name="email" type="email" /></label>
      <label className="field-label">Lead source<select className="field-input" name="source" defaultValue={(sources || []).some((source) => source.source_key === "phone") ? "phone" : sources?.[0]?.source_key || "other"}>{(sources || []).map((source) => <option value={source.source_key} key={source.source_key}>{source.label}</option>)}</select></label>
      <label className="field-label">Source details<input className="field-input" name="source_detail" placeholder="Campaign, referral name, etc." maxLength={300} /></label>
      <label className="field-label">Requirement<select className="field-input" name="listing_type" defaultValue="buy"><option value="buy">Buy</option><option value="rent">Rent</option><option value="lease">Lease</option></select></label>
      <label className="field-label">Preferred location<input className="field-input" name="preferred_location" placeholder="Locality, city or area" maxLength={160} /></label>
      <label className="field-label">Property category<select className="field-input" name="property_category" defaultValue=""><option value="">Not specified</option><option value="residential">Residential</option><option value="commercial">Commercial</option></select></label>
      <label className="field-label">Property type<input className="field-input" name="property_type" placeholder="Apartment, villa, office..." maxLength={100} /></label>
      <label className="field-label">Minimum budget (₹)<input className="field-input" name="budget_min" type="number" min="0" step="1000" /></label>
      <label className="field-label">Maximum budget (₹)<input className="field-input" name="budget_max" type="number" min="0" step="1000" /></label>
      <label className="field-label">Bedrooms<input className="field-input" name="bedrooms" type="number" min="0" max="30" /></label>
      <label className="field-label">Move-in / purchase timeline<input className="field-input" name="move_timeline" placeholder="Immediately, 3 months..." maxLength={100} /></label>
      <label className="field-label">Priority<select className="field-input" name="priority" defaultValue="normal"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
      {canAssign && <label className="field-label">Assign to<select className="field-input" name="assigned_to" defaultValue=""><option value="">Unassigned</option>{(team || []).map((member) => <option key={member.user_id} value={member.user_id}>{member.profiles?.[0]?.full_name || member.user_id.slice(0,8)} · {member.role.replaceAll("_"," ")}</option>)}</select></label>}
      <label className="field-label sm:col-span-2">Initial property interest<select className="field-input" name="interested_property_id" defaultValue=""><option value="">No property selected</option>{(properties || []).map((property) => <option key={property.id} value={property.id}>{property.title} · {property.city} ({property.property_code || property.id.slice(0,8)})</option>)}</select></label>
      <label className="field-label sm:col-span-2">Additional requirements<textarea className="field-input min-h-28" name="requirements" placeholder="Amenities, preferred floor, furnishing, parking, or other details" maxLength={2000} /></label>
      <div className="sm:col-span-2 flex flex-wrap gap-3"><Button type="submit">Create lead</Button><Button href="/admin/leads" variant="secondary">Cancel</Button></div>
    </form>
  </div>;
}
