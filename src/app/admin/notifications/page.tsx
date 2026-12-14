import Link from "next/link";
import { Bell, CheckCheck, Circle } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { markAllNotificationsRead, markNotificationRead } from "@/app/admin/notifications/actions";
import { formatWorkspaceDateTime } from "@/lib/date-time";

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ view?: string; error?: string }> }) {
  const [{ supabase, tenant, user }, params] = await Promise.all([requireAdmin(), searchParams]);
  let query = supabase.from("notifications").select("id,notification_type,title,body,action_url,entity_type,entity_id,read_at,created_at")
    .eq("tenant_id", tenant.id).eq("recipient_user_id", user.id).order("created_at", { ascending: false }).limit(100);
  if (params.view === "unread") query = query.is("read_at", null);
  const { data, error } = await query;
  const notifications = data || [];
  const unread = notifications.filter((item) => !item.read_at).length;
  return <div>
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Workspace</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Notifications</h1><p className="mt-2 text-sm text-muted">Your assigned leads, follow-ups, tasks and site visit updates.</p></div>{unread > 0 && <form action={markAllNotificationsRead}><button className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-3 text-sm font-semibold text-ink hover:bg-sand"><CheckCheck size={16}/>Mark all as read</button></form>}</div>
    {params.error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{params.error}</p>}
    <div className="mt-6 flex gap-2"><Link href="/admin/notifications" className={`rounded-full px-4 py-2 text-sm font-semibold ${!params.view ? "bg-ink text-white" : "bg-white text-muted"}`}>All</Link><Link href="/admin/notifications?view=unread" className={`rounded-full px-4 py-2 text-sm font-semibold ${params.view === "unread" ? "bg-ink text-white" : "bg-white text-muted"}`}>Unread</Link><Link href="/admin/notification-settings" className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-muted">Preferences</Link></div>
    {error && <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">Notifications could not be loaded: {error.message}</p>}
    <div className="mt-5 grid gap-3">{notifications.length ? notifications.map((item) => <article key={item.id} className={`rounded-2xl border p-5 ${item.read_at ? "border-line bg-white" : "border-gold/60 bg-white shadow-sm"}`}><div className="flex items-start gap-3"><span className={`mt-1 flex size-9 shrink-0 items-center justify-center rounded-xl ${item.read_at ? "bg-sand text-muted" : "bg-gold/20 text-gold-dark"}`}>{item.read_at ? <Bell size={16}/> : <Circle size={10} fill="currentColor"/>}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold text-ink">{item.title}</h2><time className="text-xs text-muted">{formatWorkspaceDateTime(item.created_at, tenant.timezone || "Asia/Kolkata")}</time></div><p className="mt-1 text-sm leading-6 text-muted">{item.body}</p><div className="mt-3 flex flex-wrap gap-3">{item.action_url && <Link href={item.action_url} className="text-sm font-semibold text-gold-dark hover:underline">Open details</Link>}{!item.read_at && <form action={markNotificationRead}><input type="hidden" name="notification_id" value={item.id}/><button className="text-sm font-semibold text-muted hover:text-ink">Mark as read</button></form>}</div></div></div></article>) : <div className="rounded-3xl border border-dashed border-line bg-white p-12 text-center"><Bell className="mx-auto text-muted" size={30}/><h2 className="mt-4 font-display text-xl font-semibold text-ink">Nothing to show</h2><p className="mt-2 text-sm text-muted">New workspace notifications will appear here.</p></div>}</div>
  </div>;
}
