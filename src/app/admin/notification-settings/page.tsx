import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { saveNotificationPreferences } from "@/app/admin/notification-settings/actions";
import { Button } from "@/components/ui/button";

const events = [
  ["new_lead","New lead received"],["lead_assigned","Lead assigned"],["lead_stage_changed","Lead stage changed"],
  ["follow_up_due","Follow-up approaching"],["follow_up_overdue","Follow-up overdue"],["task_assigned","Task assigned"],
  ["task_due","Task due"],["task_overdue","Task overdue"],["site_visit_scheduled","Site visit scheduled"],["site_visit_approaching","Site visit approaching"],
  ["site_visit_changed","Site visit changed"],["lead_converted","Lead converted"],["system","System updates"],
] as const;

export default async function NotificationSettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const [{ supabase, tenant, user }, params] = await Promise.all([requireAdmin(), searchParams]);
  const { data: saved } = await supabase.from("notification_preferences").select("in_app_enabled,email_enabled,whatsapp_enabled,event_preferences")
    .eq("tenant_id", tenant.id).eq("user_id", user.id).maybeSingle();
  const preferences = (saved?.event_preferences || {}) as Record<string, boolean>;
  return <div><Link href="/admin/notifications" className="text-sm font-semibold text-gold-dark">← Back to notifications</Link><h1 className="mt-3 font-display text-3xl font-semibold text-ink">Notification preferences</h1><p className="mt-2 text-sm text-muted">Choose which workspace events should appear in your inbox. Email and WhatsApp delivery also require configured integrations and customer consent.</p>
    {params.error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{params.error}</p>}{params.saved && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Preferences saved.</p>}
    <form action={saveNotificationPreferences} className="mt-6 grid gap-5"><section className="rounded-3xl border border-line bg-white p-6"><h2 className="font-display text-xl font-semibold text-ink">Delivery channels</h2><div className="mt-4 grid gap-4 sm:grid-cols-3">{[["in_app_enabled","In-app inbox",saved?.in_app_enabled !== false],["email_enabled","Email notifications",saved?.email_enabled === true]].map(([name,label,checked])=><label key={String(name)} className="flex items-center gap-3 rounded-xl bg-sand p-4 text-sm font-semibold text-ink"><input type="checkbox" name={String(name)} defaultChecked={Boolean(checked)} className="size-4 accent-[#9a7b42]"/>{String(label)}</label>)}</div><p className="mt-3 text-xs text-muted">Team email alerts use the workspace email integration. WhatsApp is reserved for approved, consent-based customer messaging and is not an internal notification channel.</p></section>
      <section className="rounded-3xl border border-line bg-white p-6"><h2 className="font-display text-xl font-semibold text-ink">Event preferences</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{events.map(([key,label])=><label key={key} className="flex items-center gap-3 border-b border-line py-2 text-sm text-ink"><input type="checkbox" name={`event_${key}`} defaultChecked={preferences[key] !== false} className="size-4 accent-[#9a7b42]"/>{label}</label>)}</div></section><div className="flex justify-end"><Button type="submit">Save preferences</Button></div></form>
  </div>;
}
