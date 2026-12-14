import { Button } from "@/components/ui/button";
import { verifyCustomDomainOwnership, requestCustomDomainVerification } from "@/app/admin/settings/domain-actions";
import { updateBusinessSettings } from "@/app/admin/settings/actions";
import { requireAdmin } from "@/lib/auth";

type SearchParams = Promise<{ error?: string; saved?: string; domain?: string; domain_name?: string }>;

export default async function SettingsPage({ searchParams }: { searchParams: SearchParams }) {
  const { tenant, supabase } = await requireAdmin(["business_owner", "business_admin"]);
  const query = await searchParams;
  const website = tenant.website_settings || {};
  const seo = (tenant as typeof tenant & { seo_settings?: Record<string, unknown> }).seo_settings || {};
  const services = Array.isArray(website.services) ? (website.services as string[]).join(", ") : "";
  const { data: domainRequests } = await supabase
    .from("domain_verification_requests")
    .select("id,domain,verification_token,status,expires_at,verified_at,created_at")
    .eq("tenant_id", tenant.id)
    .order("created_at", { ascending: false })
    .limit(5);

  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Configuration</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-ink">Website settings</h1>
      <p className="mt-2 text-sm text-muted">Manage business details, domain ownership and the content shown on your public website.</p>
      {query.error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{query.error}</p>}
      {query.saved && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Business settings saved.</p>}
      {query.domain === "verified" && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Domain ownership verified. Complete the hosting/DNS connection in your deployment provider before routing live traffic.</p>}
      {query.domain === "already_verified" && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">This domain is already verified for this workspace.</p>}
      {query.domain === "pending" && <p role="status" className="mt-5 rounded-xl bg-sand p-4 text-sm text-ink">Verification request ready for {query.domain_name || "your domain"}. Add the TXT record shown below, then verify ownership.</p>}

      <form action={updateBusinessSettings} className="mt-7 grid gap-6">
        <section className="grid gap-5 rounded-3xl border border-line bg-white p-6 sm:grid-cols-2 sm:p-8">
          <div className="sm:col-span-2"><h2 className="font-display text-xl font-semibold text-ink">Business profile</h2><p className="mt-1 text-sm text-muted">These details appear across the public website.</p></div>
          <label className="field-label sm:col-span-2">Business name<input name="name" defaultValue={tenant.name} required maxLength={140} className="field-input" /></label>
          <label className="field-label sm:col-span-2">Logo URL<input name="logo_url" type="url" defaultValue={tenant.logo_url || ""} className="field-input" placeholder="https://..." /><span className="text-xs font-normal text-muted">Use a publicly accessible logo URL. Direct logo upload is not enabled yet.</span></label>
          <label className="field-label">Workspace time zone<select name="timezone" defaultValue={tenant.timezone || "Asia/Kolkata"} className="field-input">{["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Asia/Tokyo", "Europe/London", "Europe/Paris", "America/New_York", "America/Los_Angeles", "Australia/Sydney", "UTC"].map((zone) => <option key={zone} value={zone}>{zone}</option>)}</select><span className="text-xs font-normal text-muted">Follow-up and site-visit times use this time zone.</span></label>
          <label className="field-label">Contact phone<input name="phone" defaultValue={tenant.phone || ""} className="field-input" /></label>
          <label className="field-label">Contact email<input name="email" type="email" defaultValue={tenant.email || ""} className="field-input" /></label>
          <label className="field-label sm:col-span-2">Office address<textarea name="address" rows={3} defaultValue={tenant.address || ""} className="field-input resize-y" /></label>
        </section>

        <section className="grid gap-5 rounded-3xl border border-line bg-white p-6 sm:grid-cols-2 sm:p-8">
          <div className="sm:col-span-2"><h2 className="font-display text-xl font-semibold text-ink">Homepage content</h2><p className="mt-1 text-sm text-muted">Optional content can be added; empty values use the standard page copy.</p></div>
          <label className="field-label sm:col-span-2">Hero headline<input name="hero_title" defaultValue={String(website.hero_title || "")} maxLength={160} className="field-input" /></label>
          <label className="field-label sm:col-span-2">Hero description<textarea name="hero_description" defaultValue={String(website.hero_description || "")} maxLength={500} rows={3} className="field-input resize-y" /></label>
          <label className="field-label sm:col-span-2">Services or specialties<span className="text-xs font-normal text-muted">Separate items with commas.</span><input name="services" defaultValue={services} maxLength={1000} className="field-input" placeholder="Residential sales, rentals, commercial..." /></label>
        </section>

        <section className="grid gap-5 rounded-3xl border border-line bg-white p-6 sm:grid-cols-2 sm:p-8">
          <div className="sm:col-span-2"><h2 className="font-display text-xl font-semibold text-ink">SEO defaults</h2><p className="mt-1 text-sm text-muted">Page-level metadata can override these defaults.</p></div>
          <label className="field-label sm:col-span-2">SEO title<input name="seo_title" defaultValue={String(seo.title || "")} maxLength={160} className="field-input" /></label>
          <label className="field-label sm:col-span-2">SEO description<textarea name="seo_description" defaultValue={String(seo.description || "")} maxLength={320} rows={3} className="field-input resize-y" /></label>
        </section>
        <div className="flex justify-end"><Button size="lg" type="submit">Save website settings</Button></div>
      </form>

        <section className="grid gap-5 rounded-3xl border border-line bg-white p-6 sm:p-8">
          <div><h2 className="font-display text-xl font-semibold text-ink">Custom domain</h2><p className="mt-1 text-sm text-muted">A custom domain is activated only after an ownership TXT record is verified. This prevents an unverified domain from being attached to a workspace.</p></div>
          <div className="rounded-2xl bg-sand p-4 text-sm">
            <p className="font-semibold text-ink">Current domain</p>
            <p className="mt-1 text-muted">{tenant.custom_domain ? `${tenant.custom_domain} · ${tenant.custom_domain_verified_at ? "ownership verified" : "not verified"}` : "No custom domain connected. The workspace uses its configured platform hostname."}</p>
          </div>
          <form action={requestCustomDomainVerification} className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <label className="field-label">Domain to connect<input name="domain" required maxLength={253} className="field-input" placeholder="www.yourbusiness.com" /><span className="text-xs font-normal text-muted">Enter the hostname only. Do not include https:// or a path.</span></label>
            <div className="flex items-end"><Button type="submit">Create verification record</Button></div>
          </form>
          {(domainRequests || []).filter((request: { status: string }) => request.status === "pending").map((request: { id: string; domain: string; verification_token: string; expires_at: string }) => (
            <div key={request.id} className="grid gap-4 rounded-2xl border border-line p-4">
              <div><p className="font-semibold text-ink">Pending verification · {request.domain}</p><p className="mt-1 text-xs text-muted">Expires {new Date(request.expires_at).toLocaleString("en-IN", { timeZone: tenant.timezone || "Asia/Kolkata" })}</p></div>
              <div className="grid gap-2"><span className="text-xs font-semibold text-muted">Add this DNS TXT record</span><div className="grid gap-2 sm:grid-cols-2"><input readOnly aria-label="DNS TXT record name" value={`_elvorago-verification.${request.domain}`} className="field-input font-mono text-xs" /><input readOnly aria-label="DNS TXT record value" value={request.verification_token} className="field-input font-mono text-xs" /></div><p className="text-xs leading-5 text-muted">Create a TXT record with the displayed name and value at your DNS provider. DNS changes may take time to propagate.</p></div>
              <form action={verifyCustomDomainOwnership}><input type="hidden" name="domain" value={request.domain} /><Button type="submit" variant="secondary">Verify DNS ownership</Button></form>
            </div>
          ))}
          <p className="text-xs leading-5 text-muted">After ownership verification, add the domain to the hosting project (for example, Vercel), point its DNS records to the host, and configure the Supabase Auth redirect allow-list. The verification step does not change your DNS provider or create an SSL certificate.</p>
        </section>
    </div>
  );
}
