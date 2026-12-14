import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { titleCase } from "@/lib/utils";
import { formatWorkspaceDateTime, localDateTimeToIso } from "@/lib/date-time";

const PAGE_SIZE = 25;

function nextDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1));
  return date.toISOString().slice(0, 10);
}

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ q?: string; stage?: string; source?: string; page?: string; duplicates?: string; priority?: string; assigned_to?: string; from?: string; to?: string; sort?: string }> }) {
  const [{ supabase, tenant, membership, user }, params] = await Promise.all([requireAdmin(), searchParams]);
  const canExport = ["business_owner", "business_admin", "manager"].includes(membership.role);
  const canFilterAssignee = canExport;
  const requestedPage = Number(params.page || "1");
  const page = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage)) : 1;
  const timeZone = tenant.timezone || "Asia/Kolkata";
  const toNextDay = params.to ? nextDate(params.to) : null;
  const [{ data: stages }, { data: sources }, { data: team }, result] = await Promise.all([
    supabase.from("lead_pipeline_stages").select("stage_key,label,sort_order").eq("tenant_id", tenant.id).eq("is_active", true).order("sort_order"),
    supabase.from("lead_sources").select("source_key,label").eq("tenant_id", tenant.id).eq("is_active", true).order("sort_order"),
    canFilterAssignee ? supabase.from("tenant_memberships").select("user_id,role,profiles(full_name)").eq("tenant_id", tenant.id).eq("is_active", true) : Promise.resolve({ data: [] as { user_id: string; role: string; profiles: { full_name: string | null } | null }[] }),
    (async () => {
      let query = supabase.from("leads").select("id,lead_number,name,phone,email,source,stage_key,priority,assigned_to,duplicate_review_required,created_at,next_follow_up_at", { count: "exact" }).eq("tenant_id", tenant.id);
      if (params.q) {
        const term = params.q.replace(/[^\p{L}\p{N}\s@+._-]/gu, " ").trim().slice(0, 80);
        if (term) query = query.or(`name.ilike.%${term}%,phone.ilike.%${term}%,email.ilike.%${term}%`);
      }
      if (params.stage) query = query.eq("stage_key", params.stage);
      if (params.source) query = query.eq("source", params.source);
      if (params.priority && ["low", "normal", "high", "urgent"].includes(params.priority)) query = query.eq("priority", params.priority);
      if (params.assigned_to === "unassigned") query = query.is("assigned_to", null);
      else if (params.assigned_to && canFilterAssignee) query = query.eq("assigned_to", params.assigned_to);
      else if (!canFilterAssignee) query = query.eq("assigned_to", user.id);
      if (params.duplicates === "yes") query = query.eq("duplicate_review_required", true);
      if (params.from) {
        try { query = query.gte("created_at", localDateTimeToIso(`${params.from}T00:00`, timeZone)); }
        catch { /* Ignore malformed date filters rather than failing the lead list. */ }
      }
      if (params.to && toNextDay) {
        try { query = query.lt("created_at", localDateTimeToIso(`${toNextDay}T00:00`, timeZone)); }
        catch { /* Ignore malformed date filters rather than failing the lead list. */ }
      }
      query = query.order("created_at", { ascending: params.sort === "oldest" });
      return query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    })(),
  ]);
  const leadRows = (result.data || []) as { id: string; lead_number: number; name: string; phone: string; email: string | null; source: string; stage_key: string; priority: string; assigned_to: string | null; duplicate_review_required: boolean; created_at: string; next_follow_up_at: string | null }[];
  const stageMap = new Map((stages || []).map((stage: { stage_key: string; label: string }) => [stage.stage_key, stage.label]));
  const assigneeIds = [...new Set(leadRows.map((lead) => lead.assigned_to).filter((id): id is string => Boolean(id)))];
  const { data: profiles } = assigneeIds.length ? await supabase.from("profiles").select("id,full_name").in("id", assigneeIds) : { data: [] as { id: string; full_name: string | null }[] };
  const profileMap = new Map((profiles || []).map((profile: { id: string; full_name: string | null }) => [profile.id, profile.full_name || "Team member"]));
  const pageCount = Math.max(1, Math.ceil((result.count || 0) / PAGE_SIZE));
  const pageQuery = new URLSearchParams();
  for (const key of ["q", "stage", "source", "duplicates", "priority", "assigned_to", "from", "to", "sort"] as const) {
    const value = params[key];
    if (value) pageQuery.set(key, value);
  }

  return <div>
    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Customer relationship management</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">All leads</h1><p className="mt-2 text-sm text-muted">Manage enquiries, requirements, priorities and ownership.</p></div><div className="flex flex-wrap gap-2">{canExport && <Button href="/api/admin/leads/export" variant="secondary">Export CSV</Button>}<Button href="/admin/leads/new"><Plus size={16}/>Add lead</Button></div></div>
    {params.q || params.stage || params.source || params.duplicates || params.priority || params.assigned_to || params.from || params.to ? <p className="mt-5 text-xs text-muted">Filtered lead records</p> : null}
    <form method="get" className="mt-6 grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2 xl:grid-cols-4">
      <label className="relative sm:col-span-2 xl:col-span-2"><span className="sr-only">Search leads</span><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"/><input className="field-input pl-10" name="q" defaultValue={params.q} placeholder="Search name, phone or email"/></label>
      <label className="field-label">Pipeline stage<select className="field-input" name="stage" defaultValue={params.stage || ""}><option value="">All stages</option>{(stages || []).map((stage: { stage_key: string; label: string }) => <option value={stage.stage_key} key={stage.stage_key}>{stage.label}</option>)}</select></label>
      <label className="field-label">Lead source<select className="field-input" name="source" defaultValue={params.source || ""}><option value="">All sources</option>{(sources || []).map((source: { source_key: string; label: string }) => <option value={source.source_key} key={source.source_key}>{source.label}</option>)}</select></label>
      <label className="field-label">Priority<select className="field-input" name="priority" defaultValue={params.priority || ""}><option value="">All priorities</option>{["low","normal","high","urgent"].map((value)=><option value={value} key={value}>{titleCase(value)}</option>)}</select></label>
      <label className="field-label">Duplicate review<select className="field-input" name="duplicates" defaultValue={params.duplicates || ""}><option value="">All leads</option><option value="yes">Needs review</option></select></label>
      {canFilterAssignee && <label className="field-label">Assigned agent<select className="field-input" name="assigned_to" defaultValue={params.assigned_to || ""}><option value="">All agents</option><option value="unassigned">Unassigned</option>{(team || []).map((member: { user_id: string; role: string; profiles: { full_name: string | null } | null })=><option key={member.user_id} value={member.user_id}>{member.profiles?.full_name || member.user_id.slice(0,8)} · {titleCase(member.role)}</option>)}</select></label>}
      <label className="field-label">Created from<input className="field-input" type="date" name="from" defaultValue={params.from || ""}/></label>
      <label className="field-label">Created to<input className="field-input" type="date" name="to" defaultValue={params.to || ""}/></label>
      <label className="field-label">Sort by<select className="field-input" name="sort" defaultValue={params.sort || "newest"}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
      <div className="flex items-end gap-2"><button className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-ink px-5 text-sm font-bold text-white">Filter</button><Link href="/admin/leads" className="inline-flex h-12 items-center rounded-full border border-line px-4 text-sm font-semibold text-ink">Clear</Link></div>
    </form>
    <div className="mt-5 overflow-hidden rounded-3xl border border-line bg-white">{result.error ? <p className="p-8 text-sm text-red-700">Unable to load leads: {result.error.message}</p> : leadRows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-sand text-xs uppercase tracking-wider text-muted"><tr><th className="px-6 py-4">Customer</th><th className="px-4 py-4">Stage</th><th className="px-4 py-4">Source</th><th className="px-4 py-4">Priority</th><th className="px-4 py-4">Assigned to</th><th className="px-4 py-4">Created</th><th className="px-6 py-4 text-right">Action</th></tr></thead><tbody className="divide-y divide-line">{leadRows.map((lead) => <tr key={lead.id} className="hover:bg-[#fcfcfa]"><td className="px-6 py-4"><p className="font-semibold text-ink">{lead.name}</p><p className="mt-1 text-xs text-muted">{lead.phone} · #{lead.lead_number}</p>{lead.duplicate_review_required && <span className="mt-2 inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-800">Possible duplicate</span>}</td><td className="px-4 py-4"><span className="rounded-full bg-sand px-3 py-1.5 text-xs font-semibold text-ink">{stageMap.get(lead.stage_key) || titleCase(lead.stage_key)}</span></td><td className="px-4 py-4 text-muted">{titleCase(lead.source)}</td><td className="px-4 py-4"><span className={`text-xs font-semibold ${lead.priority === "urgent" ? "text-red-700" : lead.priority === "high" ? "text-amber-700" : "text-muted"}`}>{titleCase(lead.priority)}</span></td><td className="px-4 py-4 text-muted">{lead.assigned_to ? profileMap.get(lead.assigned_to) || "Team member" : "Unassigned"}</td><td className="px-4 py-4 text-xs text-muted">{formatWorkspaceDateTime(lead.created_at, timeZone)}</td><td className="px-6 py-4 text-right"><Link href={`/admin/leads/${lead.id}`} className="font-semibold text-ink underline underline-offset-4">Open</Link></td></tr>)}</tbody></table></div> : <div className="px-6 py-16 text-center"><h2 className="font-display text-xl font-semibold text-ink">No leads found</h2><p className="mt-2 text-sm text-muted">Website enquiries will appear here automatically. You can also add a lead manually.</p><Button href="/admin/leads/new" className="mt-6"><Plus size={16}/>Add first lead</Button></div>}</div>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted">{result.count || 0} leads · Page {page} of {pageCount}</p><nav aria-label="Lead pages" className="flex items-center gap-2">{page > 1 && <Link href={`/admin/leads?${pageQuery.toString()}&page=${page - 1}`} className="rounded-full border border-line px-4 py-2 text-xs font-semibold text-ink">Previous</Link>}{page < pageCount && <Link href={`/admin/leads?${pageQuery.toString()}&page=${page + 1}`} className="rounded-full border border-line px-4 py-2 text-xs font-semibold text-ink">Next</Link>}</nav></div>
  </div>;
}
