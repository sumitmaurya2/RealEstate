import { updatePlatformTenant } from "@/app/platform/actions";
import { requirePlatformAdmin } from "@/lib/platform-auth";
import { Button } from "@/components/ui/button";

export default async function PlatformTenantsPage({ searchParams }: { searchParams: Promise<{ error?: string; updated?: string }> }) {
  const { admin } = await requirePlatformAdmin();
  const query = await searchParams;
  const { data: tenants, error } = await admin.from("tenants").select("id,name,slug,custom_domain,custom_domain_verified_at,is_active,website_enabled,created_at").order("created_at", { ascending: false }).limit(250);
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Platform administration</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-ink">Workspaces</h1>
      <p className="mt-2 text-sm text-muted">Review and restrict tenant workspaces. Changes are recorded in the tenant audit log.</p>
      {query.error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{query.error}</p>}
      {query.updated && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Workspace settings updated.</p>}
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">Could not load workspaces: {error.message}</p>}
      <div className="mt-7 grid gap-4">{(tenants || []).map((tenant: { id: string; name: string; slug: string; custom_domain: string | null; custom_domain_verified_at: string | null; is_active: boolean; website_enabled: boolean; created_at: string }) => <article key={tenant.id} className="rounded-3xl border border-line bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-xl font-semibold text-ink">{tenant.name}</h2><p className="mt-1 text-xs text-muted">{tenant.slug} · Created {new Date(tenant.created_at).toLocaleDateString("en-IN")}</p><p className="mt-1 text-xs text-muted">{tenant.custom_domain ? `${tenant.custom_domain} · ${tenant.custom_domain_verified_at ? "verified" : "not verified"}` : "No custom domain"}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${tenant.is_active && tenant.website_enabled ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{tenant.is_active && tenant.website_enabled ? "Active" : "Restricted"}</span></div>
        <form action={updatePlatformTenant} className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><input type="hidden" name="tenant_id" value={tenant.id} /><label className="field-label">Workspace status<select name="is_active" defaultValue={String(tenant.is_active)} className="field-input"><option value="true">Active</option><option value="false">Suspended</option></select></label><label className="field-label">Public website<select name="website_enabled" defaultValue={String(tenant.website_enabled)} className="field-input"><option value="true">Enabled</option><option value="false">Disabled</option></select></label><Button type="submit">Save controls</Button></form>
      </article>)}</div>
      {tenants && tenants.length === 250 && <p className="mt-5 text-xs text-muted">Showing the latest 250 workspaces. Add a paginated search before operating a larger production platform.</p>}
    </div>
  );
}
