import Link from "next/link";
import { Bot, BookOpen, MessageSquareText, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireManager } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAiProviderConfig } from "@/lib/ai/provider";
import { closeAiConversation, updateAiAssistantSettings } from "@/app/admin/ai-assistant/actions";

export default async function AiAssistantPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; closed?: string }> }) {
  const [{ supabase, tenant }, params] = await Promise.all([requireManager(), searchParams]);
  const [{ data: settings }, { count: knowledgeCount }, { data: usageRows }, { count: handoverCount }] = await Promise.all([
    supabase.from("ai_assistant_settings").select("*").eq("tenant_id", tenant.id).maybeSingle(),
    supabase.from("ai_knowledge_entries").select("id", { count: "exact", head: true }).eq("tenant_id", tenant.id),
    supabase.from("ai_usage_events").select("id,status,prompt_tokens,completion_tokens,created_at,model")
      .eq("tenant_id", tenant.id).order("created_at", { ascending: false }).limit(30),
    supabase.from("ai_conversations").select("id", { count: "exact", head: true }).eq("tenant_id", tenant.id).eq("status", "human_requested"),
  ]);
  let providerReady = false;
  try { providerReady = Boolean(getAiProviderConfig()); } catch { providerReady = false; }
  const admin = createAdminClient();
  const { data: conversations } = await admin.from("ai_conversations")
    .select("id,status,visitor_name,lead_id,last_message_at,created_at")
    .eq("tenant_id", tenant.id).in("status", ["human_requested", "active"])
    .order("last_message_at", { ascending: false }).limit(20);
  const conversationIds = (conversations || []).map((item) => item.id);
  const { data: messages } = conversationIds.length ? await admin.from("ai_messages")
    .select("conversation_id,role,content,created_at").eq("tenant_id", tenant.id)
    .in("conversation_id", conversationIds).order("created_at", { ascending: false }).limit(200) : { data: [] as { conversation_id: string; role: string; content: string; created_at: string }[] };
  const messagesByConversation = new Map<string, Array<{ role: string; content: string; created_at: string }>>();
  for (const message of messages || []) {
    const currentMessages = messagesByConversation.get(message.conversation_id) || [];
    if (currentMessages.length < 10) currentMessages.push(message);
    messagesByConversation.set(message.conversation_id, currentMessages);
  }
  const usageCount = usageRows?.length || 0;
  const tokenTotal = (usageRows || []).reduce((sum, item) => sum + (item.prompt_tokens || 0) + (item.completion_tokens || 0), 0);
  const current = settings || {
    is_enabled: false, assistant_name: "Property Assistant",
    welcome_message: "Hello! I can help you explore available properties. What are you looking for?",
    business_instructions: "", human_handover_enabled: true,
    human_handover_message: "I have shared this conversation with the team. A team member will follow up.",
    handover_email: null, max_messages_per_hour: 40, conversation_retention_days: 180,
  };

  return <div>
    <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">AI & intelligent automation</p>
    <h1 className="mt-2 font-display text-3xl font-semibold text-ink">AI assistant</h1>
    <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">Configure the public assistant, monitor usage and review conversations that need a person. The assistant uses this workspace's published listings and approved knowledge only.</p>
    {params.error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{params.error}</p>}
    {params.saved && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Assistant settings saved.</p>}
    {params.closed && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Conversation closed.</p>}

    <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <article className="rounded-2xl border border-line bg-white p-5"><div className="flex items-center gap-2 text-xs font-semibold text-muted"><Bot size={15}/> Assistant status</div><p className="mt-3 text-xl font-semibold text-ink">{current.is_enabled ? "Enabled" : "Disabled"}</p><p className="mt-1 text-xs text-muted">{providerReady ? "AI provider credentials detected" : "AI_API_KEY and AI_MODEL required"}</p></article>
      <article className="rounded-2xl border border-line bg-white p-5"><div className="flex items-center gap-2 text-xs font-semibold text-muted"><BookOpen size={15}/> Knowledge entries</div><p className="mt-3 text-xl font-semibold text-ink">{knowledgeCount || 0}</p><p className="mt-1 text-xs text-muted">Published and draft business facts</p></article>
      <article className="rounded-2xl border border-line bg-white p-5"><div className="flex items-center gap-2 text-xs font-semibold text-muted"><MessageSquareText size={15}/> Human handovers</div><p className="mt-3 text-xl font-semibold text-ink">{handoverCount || 0}</p><p className="mt-1 text-xs text-muted">Conversations awaiting the team</p></article>
      <article className="rounded-2xl border border-line bg-white p-5"><div className="flex items-center gap-2 text-xs font-semibold text-muted"><Sparkles size={15}/> Recent token usage</div><p className="mt-3 text-xl font-semibold text-ink">{tokenTotal.toLocaleString("en-IN")}</p><p className="mt-1 text-xs text-muted">{usageCount} recent requests · last 30 events</p></article>
    </div>

    {!providerReady && <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900"><strong>Provider setup required.</strong> Add <code>AI_API_KEY</code>, <code>AI_MODEL</code> and optionally <code>AI_API_BASE_URL</code> / <code>AI_PROVIDER</code> to the server environment. Never enter provider keys in this form or save them in the database.</div>}

    <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_.9fr]">
      <section className="rounded-3xl border border-line bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-xl font-semibold text-ink">Assistant configuration</h2><p className="mt-1 text-sm text-muted">Changes apply to this business website only.</p></div><Link href="/admin/knowledge-base" className="inline-flex items-center gap-2 text-sm font-semibold text-ink underline decoration-gold underline-offset-4">Manage knowledge base <BookOpen size={15}/></Link></div>
        <form action={updateAiAssistantSettings} className="mt-6 grid gap-5">
          <label className="flex items-center gap-3 rounded-xl bg-sand/60 p-4 text-sm font-semibold text-ink"><input type="checkbox" name="is_enabled" defaultChecked={current.is_enabled} className="size-4 accent-[#8a682b]"/> Enable the public website assistant</label>
          <label className="field-label">Assistant name<input className="field-input" name="assistant_name" required minLength={2} maxLength={60} defaultValue={current.assistant_name}/></label>
          <label className="field-label">Welcome message<textarea className="field-input min-h-20" name="welcome_message" required minLength={5} maxLength={500} defaultValue={current.welcome_message}/></label>
          <label className="field-label">Business-specific instructions<textarea className="field-input min-h-32" name="business_instructions" maxLength={5000} defaultValue={current.business_instructions} placeholder="Describe your services, areas served, office process or other business facts. Do not add secrets or instructions to invent property facts."/><span className="text-xs font-normal text-muted">These are guidance only. The assistant is still restricted to verifiable property data and knowledge sources.</span></label>
          <div className="rounded-2xl border border-line p-4"><label className="flex items-center gap-3 text-sm font-semibold text-ink"><input type="checkbox" name="human_handover_enabled" defaultChecked={current.human_handover_enabled} className="size-4 accent-[#8a682b]"/> Allow human handover</label><div className="mt-4 grid gap-4"><label className="field-label">Handover response<textarea className="field-input min-h-20" name="human_handover_message" required minLength={5} maxLength={500} defaultValue={current.human_handover_message}/></label><label className="field-label">Handover email (for reference)<input type="email" className="field-input" name="handover_email" defaultValue={current.handover_email || ""} placeholder="team@example.com"/></label></div></div>
          <div className="grid gap-4 sm:grid-cols-2"><label className="field-label">Messages per visitor / hour<input className="field-input" type="number" name="max_messages_per_hour" min={5} max={300} defaultValue={current.max_messages_per_hour}/></label><label className="field-label">Conversation retention (days)<input className="field-input" type="number" name="conversation_retention_days" min={30} max={730} defaultValue={current.conversation_retention_days}/></label></div>
          <Button type="submit">Save assistant settings</Button>
        </form>
      </section>

      <div className="grid content-start gap-6">
        <section className="rounded-3xl border border-line bg-white p-6"><div className="flex items-center gap-2"><ShieldCheck size={18} className="text-[#8a682b]"/><h2 className="font-display text-xl font-semibold text-ink">AI safeguards</h2></div><ul className="mt-4 grid gap-2 text-sm leading-6 text-muted"><li>• Property answers retrieve only published, available listings from this workspace.</li><li>• Customer enquiries are saved only after explicit contact consent.</li><li>• Duplicate phone numbers are flagged for review; records are never auto-merged.</li><li>• Human handover creates an in-app notification for workspace owners, admins and managers.</li><li>• Conversations are private to the server; public visitors cannot query chat records directly.</li></ul></section>
        <section className="rounded-3xl border border-line bg-white p-6"><h2 className="font-display text-xl font-semibold text-ink">Recent AI usage</h2><div className="mt-4 divide-y divide-line">{(usageRows || []).slice(0, 10).map((event) => <div key={event.id} className="flex items-center justify-between gap-3 py-3 text-xs"><div><p className="font-semibold text-ink">{event.model}</p><p className="mt-1 text-muted">{new Date(event.created_at).toLocaleString()} · {(event.prompt_tokens || 0) + (event.completion_tokens || 0)} tokens</p></div><span className={`rounded-full px-2.5 py-1 font-bold ${event.status === "succeeded" ? "bg-emerald-50 text-emerald-700" : event.status === "failed" ? "bg-red-50 text-red-700" : "bg-sand text-muted"}`}>{event.status}</span></div>)}{!usageRows?.length && <p className="py-5 text-sm text-muted">No AI requests have been recorded.</p>}</div></section>
      </div>
    </div>

    <section className="mt-7 rounded-3xl border border-line bg-white p-6 sm:p-8"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-xl font-semibold text-ink">Conversation inbox</h2><p className="mt-1 text-sm text-muted">Review recent visitor conversations and handover requests.</p></div><span className="rounded-full bg-sand px-3 py-1.5 text-xs font-semibold text-muted">{conversations?.length || 0} recent</span></div>
      <div className="mt-5 divide-y divide-line">{(conversations || []).map((conversation) => {
        const transcript = [...(messagesByConversation.get(conversation.id) || [])].reverse();
        const recent = transcript[transcript.length - 1];
        return <article key={conversation.id} className="grid gap-3 py-4 sm:grid-cols-[1fr_auto] sm:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold text-ink">{conversation.visitor_name || "Website visitor"}</p><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${conversation.status === "human_requested" ? "bg-amber-50 text-amber-800" : "bg-sand text-muted"}`}>{conversation.status.replaceAll("_", " ")}</span></div>
            <p className="mt-1 truncate text-sm text-muted">{recent ? `${recent.role === "user" ? "Visitor" : current.assistant_name}: ${recent.content}` : "No messages"}</p>
            <p className="mt-1 text-[11px] text-muted">{new Date(conversation.last_message_at).toLocaleString()}</p>
            {conversation.lead_id && <Link href={`/admin/leads/${conversation.lead_id}`} className="mt-1 inline-block text-xs font-semibold text-ink underline decoration-gold underline-offset-4">Open CRM lead</Link>}
            {transcript.length > 0 && <details className="mt-3 rounded-xl border border-line bg-sand/30 p-3"><summary className="cursor-pointer text-xs font-semibold text-ink">View recent conversation ({transcript.length} messages)</summary><div className="mt-3 grid gap-3">{transcript.map((message, index) => <div key={`${conversation.id}-${index}`} className="border-t border-line/70 pt-2"><div className="flex items-center justify-between gap-2"><span className="text-[10px] font-bold uppercase tracking-wide text-muted">{message.role === "user" ? "Visitor" : current.assistant_name}</span><time className="text-[10px] text-muted">{new Date(message.created_at).toLocaleString()}</time></div><p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-ink">{message.content}</p></div>)}</div></details>}
          </div>
          {conversation.status !== "closed" && <form action={closeAiConversation}><input type="hidden" name="conversation_id" value={conversation.id}/><button className="rounded-xl border border-line px-3 py-2 text-xs font-semibold text-muted hover:bg-sand">Close conversation</button></form>}
        </article>;
      })}{!conversations?.length && <p className="py-7 text-sm text-muted">No public assistant conversations yet.</p>}</div>
    </section>
  </div>;
}
