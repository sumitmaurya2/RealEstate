import Link from "next/link";
import { BookOpen, FilePlus2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireManager } from "@/lib/auth";
import { createKnowledgeEntry, deleteKnowledgeEntry, updateKnowledgeEntry } from "@/app/admin/knowledge-base/actions";

const categories = [
  ["business", "Business information"], ["services", "Services"], ["locations", "Locations served"],
  ["policies", "Policies"], ["buying", "Buying"], ["renting", "Renting"], ["fees", "Fees"], ["general", "General"],
] as const;

export default async function KnowledgeBasePage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; deleted?: string }> }) {
  const [{ supabase, tenant }, params] = await Promise.all([requireManager(), searchParams]);
  const { data: entries } = await supabase.from("ai_knowledge_entries")
    .select("id,title,content,category,is_published,updated_at")
    .eq("tenant_id", tenant.id).order("updated_at", { ascending: false });
  return <div>
    <Link href="/admin/ai-assistant" className="text-sm font-semibold text-muted hover:text-ink">← Back to AI assistant</Link>
    <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">AI & intelligent automation</p>
    <h1 className="mt-2 font-display text-3xl font-semibold text-ink">Knowledge base</h1>
    <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">Add verified business facts, service details, locations and policies. Published entries are available to this tenant's public assistant. Do not add customer secrets, payment credentials or private records.</p>
    {params.error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{params.error}</p>}
    {params.saved && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Knowledge entry saved.</p>}
    {params.deleted && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Knowledge entry deleted.</p>}

    <div className="mt-6 grid items-start gap-6 xl:grid-cols-[.8fr_1.2fr]">
      <section className="rounded-3xl border border-line bg-white p-6"><div className="flex items-center gap-2"><FilePlus2 size={18} className="text-[#8a682b]"/><h2 className="font-display text-xl font-semibold text-ink">Add information</h2></div><form action={createKnowledgeEntry} className="mt-5 grid gap-4">
        <label className="field-label">Title<input className="field-input" name="title" required minLength={2} maxLength={180} placeholder="Service areas or office process"/></label>
        <label className="field-label">Category<select className="field-input" name="category">{categories.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label className="field-label">Verified content<textarea className="field-input min-h-44 resize-y" name="content" required minLength={5} maxLength={8000} placeholder="Enter facts the assistant can share with website visitors."/></label>
        <label className="flex items-center gap-2 text-sm font-medium text-ink"><input type="checkbox" name="is_published" defaultChecked className="size-4 accent-[#8a682b]"/> Publish for the public assistant</label>
        <Button type="submit">Add knowledge entry</Button>
      </form></section>

      <section className="grid gap-4"><div className="flex items-center justify-between"><div className="flex items-center gap-2"><BookOpen size={18} className="text-[#8a682b]"/><h2 className="font-display text-xl font-semibold text-ink">Workspace knowledge</h2></div><span className="rounded-full bg-sand px-3 py-1.5 text-xs font-semibold text-muted">{entries?.length || 0} entries</span></div>
        {(entries || []).map((entry) => <article key={entry.id} className="rounded-2xl border border-line bg-white p-5"><form action={updateKnowledgeEntry} className="grid gap-4"><input type="hidden" name="entry_id" value={entry.id}/><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold text-ink">{entry.title}</h3><p className="mt-1 text-xs text-muted">{categories.find(([value])=>value===entry.category)?.[1] || entry.category} · Updated {new Date(entry.updated_at).toLocaleDateString()}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${entry.is_published ? "bg-emerald-50 text-emerald-700" : "bg-sand text-muted"}`}>{entry.is_published ? "Published" : "Draft"}</span></div>
            <label className="field-label">Title<input className="field-input" name="title" defaultValue={entry.title} required minLength={2} maxLength={180}/></label>
            <label className="field-label">Category<select className="field-input" name="category" defaultValue={entry.category}>{categories.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
            <label className="field-label">Content<textarea className="field-input min-h-28 resize-y" name="content" defaultValue={entry.content} required minLength={5} maxLength={8000}/></label>
            <div className="flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-2 text-sm font-medium text-ink"><input type="checkbox" name="is_published" defaultChecked={entry.is_published} className="size-4 accent-[#8a682b]"/> Published</label><div className="flex gap-2"><Button type="submit" size="sm">Save changes</Button></div></div>
          </form><form action={deleteKnowledgeEntry} className="mt-2 flex justify-end"><input type="hidden" name="entry_id" value={entry.id}/><button type="submit" className="rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50">Delete entry</button></form></article>)}
        {!entries?.length && <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center"><BookOpen size={26} className="mx-auto text-muted"/><p className="mt-3 text-sm font-semibold text-ink">No knowledge entries yet</p><p className="mt-1 text-xs text-muted">Start with office details, service areas and common property questions.</p></div>}
      </section>
    </div>
  </div>;
}
