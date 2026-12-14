import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { updateLeadStage } from "@/app/admin/leads/actions";

export default async function PipelinePage() {
  const { supabase, tenant } = await requireAdmin();
  const [{ data: stages, error: stageError }, { data: leads, error: leadError }] = await Promise.all([
    supabase.from("lead_pipeline_stages").select("stage_key,label,sort_order,is_won,is_lost").eq("tenant_id", tenant.id).eq("is_active", true).order("sort_order"),
    supabase.from("leads").select("id,lead_number,name,phone,stage_key,priority,assigned_to,created_at").eq("tenant_id", tenant.id).order("created_at", { ascending: false }).limit(250),
  ]);
  const rows = (leads || []) as { id: string; lead_number: number; name: string; phone: string; stage_key: string; priority: string; assigned_to: string | null; created_at: string }[];
  const ids = [...new Set(rows.map((row) => row.assigned_to).filter((id): id is string => Boolean(id)))];
  const { data: profiles } = ids.length ? await supabase.from("profiles").select("id,full_name").in("id", ids) : { data: [] as { id: string; full_name: string | null }[] };
  const profileMap = new Map((profiles || []).map((profile: { id: string; full_name: string | null }) => [profile.id, profile.full_name || "Team member"]));
  const stageCounts = await Promise.all((stages || []).map(async (stage: { stage_key: string }) => {
    const { count, error } = await supabase.from("leads").select("id", { count: "exact", head: true }).eq("tenant_id", tenant.id).eq("stage_key", stage.stage_key);
    return [stage.stage_key, error ? null : (count || 0)] as const;
  }));
  const stageCountMap = new Map(stageCounts);
  return <div>
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Sales operations</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Lead pipeline</h1><p className="mt-2 text-sm text-muted">Track each customer from first enquiry through conversion.</p></div><div className="flex flex-wrap gap-2"><Button href="/admin/leads/new">Add lead</Button><Button href="/admin/pipeline/settings" variant="secondary">Pipeline settings</Button></div></div>
    {(stageError || leadError) && <p className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">Unable to load pipeline: {(stageError || leadError)?.message}</p>}
    <p className="mt-5 rounded-xl border border-line bg-white px-4 py-3 text-xs leading-5 text-muted">Stage totals include all leads visible to your account. This board loads the latest 250 accessible leads and shows up to 20 cards per stage; use the searchable leads table to browse and page through the full list.</p>
    <div className="mt-7 grid gap-4 xl:grid-cols-3 2xl:grid-cols-4">{(stages || []).map((stage: { stage_key: string; label: string; is_won: boolean; is_lost: boolean }) => {
      const stageLeads = rows.filter((lead) => lead.stage_key === stage.stage_key);
      return <section key={stage.stage_key} className="min-w-0 rounded-2xl border border-line bg-[#f0f0eb] p-3"><header className="flex items-center justify-between gap-3 px-2 py-2"><div><h2 className="text-sm font-bold text-ink">{stage.label}</h2><p className="mt-1 text-xs text-muted">{stageCountMap.get(stage.stage_key) ?? "Count unavailable"} total · {stageLeads.length} loaded</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${stage.is_won ? "bg-emerald-100 text-emerald-800" : stage.is_lost ? "bg-red-100 text-red-800" : "bg-white text-muted"}`}>{stage.is_won ? "Won" : stage.is_lost ? "Lost" : "Open"}</span></header><div className="mt-2 grid gap-3">{stageLeads.slice(0, 20).map((lead) => <article key={lead.id} className="rounded-xl border border-line bg-white p-4"><Link href={`/admin/leads/${lead.id}`} className="block"><div className="flex items-start justify-between gap-2"><p className="font-semibold text-ink">{lead.name}</p><span className={`shrink-0 text-[10px] font-bold uppercase ${lead.priority === "urgent" ? "text-red-700" : lead.priority === "high" ? "text-amber-700" : "text-muted"}`}>{lead.priority}</span></div><p className="mt-1 text-xs text-muted">{lead.phone} · #{lead.lead_number}</p><p className="mt-3 truncate border-t border-line pt-3 text-[11px] text-muted">{lead.assigned_to ? profileMap.get(lead.assigned_to) || "Team member" : "Unassigned"}</p></Link><form action={updateLeadStage} className="mt-3 flex gap-2"><input type="hidden" name="lead_id" value={lead.id}/><select name="stage_key" defaultValue={lead.stage_key} aria-label={`Move ${lead.name} to stage`} className="field-input h-9 min-w-0 flex-1 text-xs">{(stages || []).map((option: { stage_key: string; label: string })=><option value={option.stage_key} key={option.stage_key}>{option.label}</option>)}</select><button type="submit" className="rounded-full bg-ink px-3 text-xs font-bold text-white">Move</button></form></article>)}{stageLeads.length === 0 && <p className="rounded-xl border border-dashed border-line bg-white/60 px-4 py-8 text-center text-xs text-muted">No leads in this stage</p>}{stageLeads.length > 20 && <p className="px-2 text-xs text-muted">Showing 20 of {stageLeads.length} loaded cards.</p>}</div></section>;
    })}</div>
    <div className="mt-6 flex flex-wrap gap-3"><Button href="/admin/leads" variant="secondary">View all leads</Button><Button href="/admin/tasks" variant="secondary">Open follow-ups and tasks</Button></div>
  </div>;
}
