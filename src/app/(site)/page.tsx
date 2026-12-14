import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Building2, CheckCircle2, Compass, Handshake, House, ShieldCheck } from "lucide-react";
import { PropertyCard } from "@/components/properties/property-card";
import { PropertySearch } from "@/components/properties/property-search";
import { SamplePropertyCard } from "@/components/properties/sample-property-card";
import { SectionHeading } from "@/components/ui/section-heading";
import { Button } from "@/components/ui/button";
import { getFeaturedProperties, getProperties } from "@/lib/properties";
import { SAMPLE_PROPERTIES } from "@/lib/sample-properties";
import { getPublicTenant } from "@/lib/tenant";
import { buildMetadata } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata() { return buildMetadata("Find a place to call yours", "Explore property listings and connect with a local real estate team."); }

async function getPublishedContent() {
  const tenant = await getPublicTenant();
  if (!tenant) return { testimonials: [], locations: [] };
  try {
    const supabase = await createClient();
    const [{ data: testimonials }, { data: locations }] = await Promise.all([
      supabase.from("testimonials").select("id,customer_name,content,role_label,rating").eq("tenant_id", tenant.id).eq("is_published", true).order("sort_order").limit(3),
      supabase.from("locations").select("id,name,city,state,country").eq("tenant_id", tenant.id).eq("is_active", true).order("name").limit(6),
    ]);
    return { testimonials: testimonials || [], locations: locations || [] };
  } catch { return { testimonials: [], locations: [] }; }
}

export default async function HomePage() {
  const [properties, latestResult, tenant, content] = await Promise.all([getFeaturedProperties(3), getProperties({sort:"newest",page:1}), getPublicTenant(), getPublishedContent()]);
  const featuredIds = new Set(properties.map(property => property.id));
  const latestProperties = latestResult.properties.filter(property => !featuredIds.has(property.id)).slice(0, 3);
  const services = Array.isArray(tenant?.website_settings?.services) ? tenant.website_settings.services as string[] : [];
  return (
    <>
      <section className="relative isolate overflow-hidden bg-ink">
        <Image src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=2200&q=90" alt="Warm, modern living room in a residential home" fill priority sizes="100vw" className="-z-10 object-cover opacity-35" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/85 to-ink/30" />
        <div className="container-shell grid min-h-[610px] items-center gap-12 py-20 lg:grid-cols-[1.1fr_.9fr] lg:py-24">
          <div className="max-w-2xl">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] text-gold"><span className="size-1.5 rounded-full bg-gold" />A more considered move</p>
            <h1 className="font-display text-5xl leading-[1.08] tracking-tight text-white sm:text-6xl lg:text-[68px]">{typeof tenant?.website_settings?.hero_title === "string" && tenant.website_settings.hero_title ? tenant.website_settings.hero_title : <>Find a place that feels <span className="italic text-gold">like yours.</span></>}</h1>
            <p className="mt-7 max-w-lg text-base leading-8 text-white/70">{typeof tenant?.website_settings?.hero_description === "string" && tenant.website_settings.hero_description ? tenant.website_settings.hero_description : "Explore available properties, compare your options and get thoughtful guidance from a team that listens."}</p>
            <div className="mt-9 flex flex-wrap gap-3"><Button href="/properties" variant="gold" size="lg">Explore properties <ArrowUpRight size={17} /></Button><Link href="/contact" className="inline-flex items-center gap-2 rounded-full border border-white/30 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10">Talk to our team</Link></div>
            <div className="mt-12 flex flex-wrap gap-x-7 gap-y-3 text-xs font-medium text-white/65"><span className="inline-flex items-center gap-2"><ShieldCheck size={15} className="text-gold" />Clear property information</span><span className="inline-flex items-center gap-2"><Handshake size={15} className="text-gold" />Human-first guidance</span></div>
          </div>
          <div className="hidden lg:block"><div className="ml-auto max-w-[450px] rounded-[30px] border border-white/20 bg-white/95 p-7 shadow-2xl"><div className="mb-6 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Start your search</p><p className="mt-1 font-display text-2xl font-semibold text-ink">What feels right?</p></div><span className="flex size-11 items-center justify-center rounded-2xl bg-sand text-ink"><Compass size={20} /></span></div><PropertySearch /><p className="mt-4 text-center text-[11px] text-muted">Search only includes published, available listings.</p></div></div>
        </div>
      </section>
      <section className="container-shell -mt-8 relative z-10 lg:hidden"><PropertySearch /></section>

      <section className="section-pad"><div className="container-shell"><div className="flex flex-col justify-between gap-6 md:flex-row md:items-end"><SectionHeading eyebrow="Selected properties" title="Spaces worth a closer look" description="A selection of currently published properties from this business." /><Button href="/properties" variant="secondary">View all properties <ArrowRight size={16} /></Button></div>
        {properties.length ? <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">{properties.map((property) => <PropertyCard key={property.id} property={property} />)}</div> : <><p className="mt-8 rounded-2xl border border-gold/30 bg-gold/10 px-5 py-3 text-sm text-ink">Demo content — these examples are for preview only and are not available listings.</p><div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">{SAMPLE_PROPERTIES.map((property) => <SamplePropertyCard key={property.title} property={property} showBrowseLink />)}</div></>}
      </div></section>

      <section className="bg-white pb-2"><div className="container-shell grid gap-4 md:grid-cols-2"><Link href="/properties?propertyCategory=residential" className="group flex items-center justify-between rounded-3xl border border-line bg-sand p-7 transition hover:border-gold sm:p-9"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Explore by category</p><h2 className="mt-2 font-display text-2xl font-semibold text-ink sm:text-3xl">Residential properties</h2><p className="mt-2 text-sm text-muted">Apartments, houses, villas and more.</p></div><span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white text-ink"><House size={22}/></span></Link><Link href="/properties?propertyCategory=commercial" className="group flex items-center justify-between rounded-3xl border border-line bg-sand p-7 transition hover:border-gold sm:p-9"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Explore by category</p><h2 className="mt-2 font-display text-2xl font-semibold text-ink sm:text-3xl">Commercial properties</h2><p className="mt-2 text-sm text-muted">Offices, shops, warehouses and more.</p></div><span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white text-ink"><Building2 size={22}/></span></Link></div></section>

      {latestProperties.length > 0 && <section className="section-pad"><div className="container-shell"><div className="flex flex-col justify-between gap-6 md:flex-row md:items-end"><SectionHeading eyebrow="Just listed" title="Recently added properties" description="The latest available listings published by this business."/><Button href="/properties?sort=newest" variant="secondary">See latest listings <ArrowRight size={16}/></Button></div><div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">{latestProperties.map(property=><PropertyCard key={property.id} property={property}/>)}</div></div></section>}

      <section className="bg-sand section-pad"><div className="container-shell grid gap-14 lg:grid-cols-[.9fr_1.1fr] lg:items-center"><div className="relative min-h-[440px] overflow-hidden rounded-[32px]"><Image src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85" alt="Sunlit home interior with a calm, natural palette" fill sizes="(max-width: 1024px) 100vw, 45vw" className="object-cover" /><div className="absolute bottom-5 left-5 max-w-[230px] rounded-2xl bg-white/95 p-5 backdrop-blur"><p className="font-display text-2xl font-semibold text-ink">A better way home.</p><p className="mt-1 text-xs leading-5 text-muted">Start with the details that matter to you.</p></div></div><div><SectionHeading eyebrow="The experience" title="A property journey built around you" description="Finding the right property is about more than a listing. It starts with understanding your plans, priorities and the details that make a place feel right." /><div className="mt-9 grid gap-6 sm:grid-cols-2">{[{icon:Compass,title:"Explore with clarity",text:"Review the details that are available and compare properties at your own pace."},{icon:Handshake,title:"Speak with a person",text:"Ask questions and connect with the business team when you need more information."},{icon:House,title:"Focus on your needs",text:"Share your budget, location and property preferences to guide the conversation."},{icon:CheckCircle2,title:"Take the next step",text:"Enquire about a listing or request a property visit from its detail page."}].map(({icon:Icon,title,text})=><div key={title} className="flex gap-4"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-gold-dark"><Icon size={19}/></span><div><h3 className="font-semibold text-ink">{title}</h3><p className="mt-1 text-sm leading-6 text-muted">{text}</p></div></div>)}</div>{services.length>0&&<div className="mt-8 flex flex-wrap gap-2">{services.map((service)=><span key={service} className="rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-ink">{service}</span>)}</div>}<Button href="/about" variant="secondary" className="mt-9">Get to know us <ArrowRight size={16}/></Button></div></div></section>

      {content.locations.length > 0 && <section className="section-pad"><div className="container-shell"><SectionHeading eyebrow="Places we cover" title="Explore our locations" description="Browse the areas currently listed by the business." /><div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{content.locations.map((location: {id:string;name:string;city:string|null;state:string|null;country:string})=><Link key={location.id} href={`/properties?q=${encodeURIComponent(location.city || location.name)}`} className="group flex items-center justify-between rounded-2xl border border-line bg-white p-5 transition hover:border-gold"><div><h3 className="font-semibold text-ink">{location.name}</h3><p className="mt-1 text-sm text-muted">{[location.city,location.state].filter(Boolean).join(", ")}</p></div><ArrowUpRight size={18} className="text-muted transition group-hover:text-ink"/></Link>)}</div></div></section>}

      {content.testimonials.length > 0 && <section className="bg-ink section-pad text-white"><div className="container-shell"><SectionHeading eyebrow="Customer voices" title="Experiences shared by customers" description="Feedback published by this business." /><div className="mt-9 grid gap-5 md:grid-cols-3">{content.testimonials.map((item: {id:string;customer_name:string;content:string;role_label:string|null;rating:number|null})=><article key={item.id} className="rounded-3xl border border-white/10 bg-white/5 p-6"><p className="text-sm leading-7 text-white/75">“{item.content}”</p><div className="mt-7 border-t border-white/10 pt-4"><p className="font-semibold">{item.customer_name}</p>{item.role_label&&<p className="mt-1 text-xs text-white/50">{item.role_label}</p>}</div></article>)}</div></div></section>}

      <section className="section-pad"><div className="container-shell"><div className="overflow-hidden rounded-[32px] bg-gold px-7 py-12 sm:px-12 lg:flex lg:items-center lg:justify-between"><div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.2em] text-ink/60">Your next chapter</p><h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">A good move starts with a conversation.</h2><p className="mt-3 max-w-xl text-sm leading-7 text-ink/70">Tell us what you have in mind. The team can help you take the next step.</p></div><Button href="/contact" variant="primary" size="lg" className="mt-8 lg:mt-0">Get in touch <ArrowUpRight size={17}/></Button></div></div></section>
    </>
  );
}
