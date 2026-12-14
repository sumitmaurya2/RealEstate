import Link from "next/link";
import { Building2, LayoutDashboard, ShieldCheck, Users } from "lucide-react";
import { requirePlatformAdmin } from "@/lib/platform-auth";
import { SignOutButton } from "@/components/admin/sign-out-button";

export default async function PlatformLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requirePlatformAdmin();
  const items = [
    { href: "/platform", label: "Overview", Icon: LayoutDashboard },
    { href: "/platform/tenants", label: "Workspaces", Icon: Building2 },
  ];
  return (
    <div className="min-h-screen bg-[#f7f7f4] lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="border-r border-line bg-white p-5 lg:flex lg:flex-col">
        <div className="flex items-center gap-3 border-b border-line pb-5"><span className="flex size-9 items-center justify-center rounded-xl bg-ink text-gold"><ShieldCheck size={19} /></span><span className="font-display text-lg font-semibold">ElvoraGo Platform</span></div>
        <nav className="mt-6 grid gap-1">{items.map(({ href, label, Icon }) => <Link key={href} href={href} className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-muted hover:bg-sand hover:text-ink"><Icon size={17} />{label}</Link>)}</nav>
        <div className="mt-8 lg:mt-auto"><p className="mb-3 text-xs leading-5 text-muted">Platform-wide controls are restricted to provisioned platform administrators.</p><SignOutButton /></div>
      </aside>
      <main className="mx-auto w-full max-w-[1440px] p-5 sm:p-8">{children}</main>
    </div>
  );
}
