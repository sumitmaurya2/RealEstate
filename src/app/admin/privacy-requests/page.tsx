import { updatePrivacyRequest } from "@/app/admin/privacy-requests/actions";
import { requireAdmin } from "@/lib/auth";
import { Button } from "@/components/ui/button";

const labels: Record<string, string> = {
  access: "Access",
  export: "Export",
  correction: "Correction",
  deletion: "Deletion",
};

export default async function PrivacyRequestsPage({ searchParams }: { searchParams: Promise<{ error?: string; updated?: string }> }) {
  const { supabase, tenant } = await requireAdmin(["business_owner", "business_admin", "manager"]);
  const query = await searchParams;
  const { data: requests, error } = await supabase
    .from("privacy_requests")
    .select("id,requester_name,requester_email,request_type,details,status,identity_verified_at,identity_verification_method,resolution_note,created_at,updated_at")
    .eq("tenant_id", tenant.id)
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Operations · Privacy</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-ink">Privacy requests</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">Review requests to access, export, correct or delete personal information. Verify the requester before closing a request. This workflow records review; it does not automatically export or delete customer data.</p>
      {query.error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{query.error}</p>}
      {query.updated && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Privacy request updated.</p>}
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">Requests could not be loaded: {error.message}</p>}
      {!error && (!requests || requests.length === 0) && <div className="mt-8 rounded-3xl border border-dashed border-line bg-white p-12 text-center"><h2 className="font-display text-xl font-semibold text-ink">No privacy requests</h2><p className="mt-2 text-sm text-muted">Requests submitted through the public privacy page will appear here.</p></div>}
      <div className="mt-7 grid gap-5">{(requests || []).map((request: { id: string; requester_name: string; requester_email: string; request_type: string; details: string; status: string; identity_verified_at: string | null; identity_verification_method: string | null; resolution_note: string | null; created_at: string }) => (
        <article key={request.id} className="rounded-3xl border border-line bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-wider text-gold-dark">{labels[request.request_type] || request.request_type} request</p><h2 className="mt-2 font-display text-xl font-semibold text-ink">{request.requester_name}</h2><a href={`mailto:${request.requester_email}`} className="mt-1 inline-block text-sm text-muted underline">{request.requester_email}</a></div>
            <div className="rounded-full bg-sand px-3 py-1.5 text-xs font-semibold text-ink">{request.status.replaceAll("_", " ")}</div>
          </div>
          <p className="mt-4 whitespace-pre-wrap rounded-2xl bg-sand/70 p-4 text-sm leading-6 text-muted">{request.details || "No additional details provided."}</p>
          <p className="mt-3 text-xs text-muted">Submitted {new Date(request.created_at).toLocaleString("en-IN", { timeZone: tenant.timezone || "Asia/Kolkata" })} · {request.identity_verified_at ? `Identity verified (${request.identity_verification_method || "method not recorded"})` : "Identity not yet verified"}</p>
          <form action={updatePrivacyRequest} className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
            <input type="hidden" name="request_id" value={request.id} />
            <label className="field-label">Workflow status<select name="status" defaultValue={request.status} className="field-input">{["submitted", "needs_information", "in_progress", "fulfilled", "rejected"].map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label>
            {!request.identity_verified_at && <label className="field-label">Identity verification method<input name="identity_verification_method" className="field-input" placeholder="e.g. verified reply to registered email" maxLength={80} /></label>}
            {!request.identity_verified_at && <label className="flex items-start gap-3 text-sm text-ink sm:col-span-2"><input type="checkbox" name="identity_verified" className="mt-0.5 size-4" />I have verified the requester’s identity using the method recorded above.</label>}
            <label className="field-label sm:col-span-2">Resolution / internal note<textarea name="resolution_note" defaultValue={request.resolution_note || ""} rows={3} maxLength={3000} className="field-input resize-y" placeholder="Record what was reviewed or completed. Do not include passwords or unnecessary sensitive details." /></label>
            <div className="sm:col-span-2"><Button type="submit">Save request status</Button></div>
          </form>
        </article>
      ))}</div>
    </div>
  );
}
