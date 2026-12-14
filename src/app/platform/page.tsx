import Link from "next/link";
import { Building2, House, Users, UserRound } from "lucide-react";
import { requirePlatformAdmin } from "@/lib/platform-auth";

export default async function PlatformOverviewPage() {
  const { admin } = await requirePlatformAdmin();
  const [tenants, profiles, properties, leads, recent] = await Promise.all([
    admin.from("tenants").select("id", { count: "exact", head: true }),
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin.from("properties").select("id", { count: "exact", head: true }),
    admin.from("leads").select("id", { count: "exact", head: true }),
    admin.from("tenants").select("id,name,slug,is_active,website_enabled,created_at").order("created_at", { ascending: false }).limit(8),
  ]);
  const stats = [
    { label: "Workspaces", value: tenants.count || 0, Icon: Building2 },
    { label: "Accounts", value: profiles.count || 0, Icon: Users },
    { label: "Properties", value: properties.count || 0, Icon: House },
    { label: "CRM leads", value: leads.count || 0, Icon: UserRound },
  ];
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Platform administration</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-ink">Platform overview</h1>
      <p className="mt-2 text-sm text-muted">Cross-workspace operational overview. Access is restricted to provisioned platform administrators.</p>
      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({ label, value, Icon }) => <div key={label} className="rounded-2xl border border-line bg-white p-5"><div className="flex size-10 items-center justify-center rounded-xl bg-sand text-gold-dark"><Icon size={19} /></div><p className="mt-5 text-sm text-muted">{label}</p><p className="mt-1 font-display text-3xl font-semibold text-ink">{value.toLocaleString("en-IN")}</p></div>)}</div>
      <section className="mt-8 rounded-3xl border border-line bg-white p-6 sm:p-8"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-xl font-semibold text-ink">Recently created workspaces</h2><p className="mt-1 text-sm text-muted">Latest tenant accounts across the platform.</p></div><Link href="/platform/tenants" className="text-sm font-semibold text-ink underline">Manage workspaces</Link></div>
        <div className="mt-5 divide-y divide-line">{(recent.data || []).map((tenant: { id: string; name: string; slug: string; is_active: boolean; website_enabled: boolean; created_at: string }) => <div key={tenant.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-semibold text-ink">{tenant.name}</p><p className="mt-1 text-xs text-muted">{tenant.slug} · {new Date(tenant.created_at).toLocaleDateString("en-IN")}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${tenant.is_active && tenant.website_enabled ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{tenant.is_active && tenant.website_enabled ? "Active" : "Restricted"}</span></div>)}{(!recent.data || recent.data.length === 0) && <p className="py-8 text-sm text-muted">No workspaces found.</p>}</div>
      </section>
    </div>
  );
}
