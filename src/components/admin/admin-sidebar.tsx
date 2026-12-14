import Link from "next/link";
import { Building2, LayoutDashboard, House, Settings, ExternalLink, MapPinned, PanelsTopLeft, Users, Workflow, ClipboardList, CalendarClock, UserRound, Bell, Zap, MessageSquare, FileText, Plug, BarChart3, Bot, BookOpen, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { SignOutButton } from "@/components/admin/sign-out-button";

const navigation = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard, roles: ["business_owner", "business_admin", "manager", "agent"] },
  { label: "All properties", href: "/admin/properties", icon: House, roles: ["business_owner", "business_admin", "manager"] },
  { label: "Add property", href: "/admin/properties/new", icon: Building2, roles: ["business_owner", "business_admin", "manager"] },
  { label: "Locations & amenities", href: "/admin/catalog", icon: MapPinned, roles: ["business_owner", "business_admin", "manager"] },
  { label: "All leads", href: "/admin/leads", icon: UserRound, roles: ["business_owner", "business_admin", "manager", "agent"] },
  { label: "Lead sources", href: "/admin/lead-sources", icon: Workflow, roles: ["business_owner", "business_admin", "manager"] },
  { label: "Lead pipeline", href: "/admin/pipeline", icon: Workflow, roles: ["business_owner", "business_admin", "manager", "agent"] },
  { label: "Follow-ups & tasks", href: "/admin/tasks", icon: ClipboardList, roles: ["business_owner", "business_admin", "manager", "agent"] },
  { label: "Site visits", href: "/admin/site-visits", icon: CalendarClock, roles: ["business_owner", "business_admin", "manager", "agent"] },
  { label: "Notifications", href: "/admin/notifications", icon: Bell, roles: ["business_owner", "business_admin", "manager", "agent"] },
  { label: "Automation rules", href: "/admin/automation", icon: Zap, roles: ["business_owner", "business_admin", "manager"] },
  { label: "Communication history", href: "/admin/communications", icon: MessageSquare, roles: ["business_owner", "business_admin", "manager", "agent"] },
  { label: "Message templates", href: "/admin/communications/templates", icon: FileText, roles: ["business_owner", "business_admin", "manager"] },
  { label: "Integrations", href: "/admin/integrations", icon: Plug, roles: ["business_owner", "business_admin"] },
  { label: "Analytics & reports", href: "/admin/analytics", icon: BarChart3, roles: ["business_owner", "business_admin", "manager"] },
  { label: "AI Assistant", href: "/admin/ai-assistant", icon: Bot, roles: ["business_owner", "business_admin", "manager"] },
  { label: "AI Knowledge Base", href: "/admin/knowledge-base", icon: BookOpen, roles: ["business_owner", "business_admin", "manager"] },
  { label: "Team members", href: "/admin/team", icon: Users, roles: ["business_owner", "business_admin"] },
  { label: "Website content", href: "/admin/content", icon: PanelsTopLeft, roles: ["business_owner", "business_admin", "manager"] },
  { label: "Privacy requests", href: "/admin/privacy-requests", icon: ShieldCheck, roles: ["business_owner", "business_admin", "manager"] },
  { label: "Website settings", href: "/admin/settings", icon: Settings, roles: ["business_owner", "business_admin"] },
];

export function AdminSidebar({ children, businessName, role, unreadCount = 0 }: { children: ReactNode; businessName: string; role: string; unreadCount?: number }) {
  return (
    <div className="min-h-screen bg-[#f7f7f4] lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="hidden border-r border-line bg-white lg:flex lg:flex-col">
        <div className="flex h-[76px] items-center gap-3 border-b border-line px-6"><span className="flex size-9 items-center justify-center rounded-xl bg-ink text-gold"><Building2 size={19} /></span><span className="font-display text-lg font-semibold">ElvoraGo</span></div>
        <div className="px-5 pt-7"><p className="truncate text-xs font-semibold uppercase tracking-wider text-muted">{businessName}</p><p className="mt-1 text-[11px] text-muted">Business workspace · {role.replaceAll("_", " ")}</p></div>
        <nav className="mt-7 grid gap-1 px-3">{navigation.filter(item=>item.roles.includes(role)).map(({ label, href, icon: Icon }) => <Link key={href} href={href} className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-muted transition hover:bg-sand hover:text-ink"><Icon size={17} />{label}{href === "/admin/notifications" && unreadCount > 0 && <span className="ml-auto rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">{unreadCount > 99 ? "99+" : unreadCount}</span>}</Link>)}</nav>
        <div className="mt-auto border-t border-line p-5"><Link href="/" className="flex items-center gap-2 text-sm font-medium text-muted hover:text-ink"><ExternalLink size={15} />View public website</Link></div>
      </aside>
      <div className="min-w-0"><header className="flex h-[76px] items-center justify-between border-b border-line bg-white px-5 sm:px-8"><div><p className="font-display text-lg font-semibold text-ink">Business workspace</p><p className="text-xs text-muted">Manage your property presence</p></div><Link href="/" className="text-sm font-semibold text-muted hover:text-ink lg:hidden">View website</Link><div className="flex items-center gap-3"><span className="hidden rounded-full bg-sand px-4 py-2 text-xs font-semibold text-muted lg:inline-flex">ElvoraGo Platform</span><SignOutButton/></div></header><nav className="flex gap-1 overflow-x-auto border-b border-line bg-white px-3 py-2 lg:hidden">{navigation.filter(item=>item.roles.includes(role)).map(({label,href})=><Link key={href} href={href} className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-muted hover:bg-sand hover:text-ink">{label}{href === "/admin/notifications" && unreadCount > 0 && <span className="rounded-full bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700">{unreadCount > 99 ? "99+" : unreadCount}</span>}</Link>)}</nav><main className="mx-auto w-full max-w-[1440px] p-5 sm:p-8">{children}</main></div>
    </div>
  );
}
