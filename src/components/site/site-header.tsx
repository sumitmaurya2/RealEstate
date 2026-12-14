import Link from "next/link";
import { Building2, Menu, Phone } from "lucide-react";
import type { Tenant } from "@/lib/tenant";

const links = [
  ["Properties", "/properties"],
  ["About", "/about"],
  ["Services", "/services"],
  ["Our team", "/team"],
];

export function SiteHeader({ tenant }: { tenant: Tenant | null }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/90 backdrop-blur-xl">
      <div className="container-shell flex h-[76px] items-center justify-between gap-5">
        <Link href="/" className="flex min-w-0 items-center gap-3" aria-label="Home">
          {tenant?.logo_url ? <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sand">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={tenant.logo_url} alt="" loading="eager" referrerPolicy="no-referrer" className="h-full w-full object-contain" /></span> : <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink text-gold"><Building2 size={21} /></span>}
          <span className="truncate font-display text-xl font-semibold tracking-tight text-ink">{tenant?.name || "Your Realty Brand"}</span>
        </Link>
        <nav className="hidden items-center gap-8 md:flex" aria-label="Main navigation">
          {links.map(([label, href]) => <Link key={href} href={href} className="text-sm font-medium text-muted transition hover:text-ink">{label}</Link>)}
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/contact" className="hidden items-center gap-2 text-sm font-semibold text-ink lg:flex"><Phone size={15} /> Get in touch</Link>
          <Link href="/properties" className="rounded-full bg-gold px-5 py-3 text-sm font-bold text-ink transition hover:bg-gold-dark">Explore homes</Link>
          <details className="relative md:hidden">
            <summary className="flex size-10 cursor-pointer list-none items-center justify-center rounded-full border border-line text-ink"><Menu size={19} /></summary>
            <div className="absolute right-0 top-12 w-52 rounded-2xl border border-line bg-white p-3 shadow-xl">
              {[...links, ["Contact", "/contact"]].map(([label, href]) => <Link key={href} href={href} className="block rounded-xl px-3 py-3 text-sm font-medium text-ink hover:bg-sand">{label}</Link>)}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
