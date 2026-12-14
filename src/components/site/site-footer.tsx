import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Building2, Mail, MapPin, Phone } from "lucide-react";
import type { Tenant } from "@/lib/tenant";

export function SiteFooter({ tenant }: { tenant: Tenant | null }) {
  return (
    <footer className="bg-ink text-white">
      <div className="container-shell grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Link href="/" className="inline-flex items-center gap-3">{tenant?.logo_url?<span className="relative size-10 overflow-hidden rounded-xl bg-white"><Image src={tenant.logo_url} alt="" fill unoptimized sizes="40px" className="object-contain"/></span>:<span className="flex size-10 items-center justify-center rounded-xl bg-gold text-ink"><Building2 size={20} /></span>}<span className="font-display text-xl font-semibold">{tenant?.name || "Your Realty Brand"}</span></Link>
          <p className="mt-5 max-w-sm text-sm leading-7 text-white/60">Thoughtful guidance for finding a place to call your own. Explore available properties or speak with our team.</p>
        </div>
        <div>
          <h3 className="mb-5 text-sm font-bold uppercase tracking-[0.18em] text-gold">Explore</h3>
          <div className="grid gap-3 text-sm text-white/65">
            <Link href="/properties" className="hover:text-white">Properties</Link><Link href="/about" className="hover:text-white">About us</Link><Link href="/team" className="hover:text-white">Our team</Link><Link href="/services" className="hover:text-white">Services</Link><Link href="/faqs" className="hover:text-white">FAQs</Link>
          </div>
        </div>
        <div>
          <h3 className="mb-5 text-sm font-bold uppercase tracking-[0.18em] text-gold">Contact</h3>
          <div className="grid gap-4 text-sm text-white/65">
            {tenant?.phone && <a href={`tel:${tenant.phone}`} className="flex items-center gap-3 hover:text-white"><Phone size={15} />{tenant.phone}</a>}
            {tenant?.email && <a href={`mailto:${tenant.email}`} className="flex items-center gap-3 hover:text-white"><Mail size={15} />{tenant.email}</a>}
            {tenant?.address && <p className="flex items-start gap-3"><MapPin className="mt-0.5 shrink-0" size={15} />{tenant.address}</p>}
            {!tenant?.phone && !tenant?.email && !tenant?.address && <p>Business contact details will appear here once configured.</p>}
            <Link href="/contact" className="mt-2 inline-flex items-center gap-2 font-semibold text-gold hover:text-white">Send an enquiry <ArrowUpRight size={15} /></Link>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10"><div className="container-shell flex flex-col justify-between gap-4 py-6 text-xs text-white/45 sm:flex-row"><span>© {new Date().getFullYear()} {tenant?.name || "Your Realty Brand"}. All rights reserved.</span><div className="flex gap-5"><Link href="/privacy" className="hover:text-white">Privacy</Link><Link href="/terms" className="hover:text-white">Terms</Link></div></div></div>
    </footer>
  );
}
