import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Bath, BedDouble, Building2, CalendarDays, CarFront, MapPin, MessageCircle, Ruler, Share2 } from "lucide-react";
import { InquiryForm } from "@/components/properties/inquiry-form";
import { PropertyCard } from "@/components/properties/property-card";
import { SectionHeading } from "@/components/ui/section-heading";
import { getProperties, getPropertyBySlug } from "@/lib/properties";
import { formatArea, formatCurrency, titleCase } from "@/lib/utils";
import { getPublicTenant } from "@/lib/tenant";
import { buildMetadata } from "@/lib/seo";
import { getCurrentSiteUrl } from "@/lib/site-url";

export async function generateMetadata({ params }: { params: Promise<{slug:string}> }) {
  const {slug}=await params;
  const property=await getPropertyBySlug(slug);
  return buildMetadata(property?.seo_title||property?.title||"Property details",property?.seo_description||property?.description||"View property details and send an enquiry.");
}

export default async function PropertyDetailPage({ params }: { params: Promise<{slug:string}> }) {
  const {slug}=await params;
  const [property,tenant]=await Promise.all([getPropertyBySlug(slug),getPublicTenant()]);
  if(!property) notFound();
  const images=[...(property.property_images||[])].sort((a,b)=>Number(b.is_cover)-Number(a.is_cover)||a.sort_order-b.sort_order);
  const {properties:similar}=await getProperties({city:property.city,page:1});
  const related=similar.filter(item=>item.id!==property.id).slice(0,3);
  const detailItems=[
    property.bedrooms!==null?{icon:BedDouble,label:"Bedrooms",value:String(property.bedrooms)}:null,
    property.bathrooms!==null?{icon:Bath,label:"Bathrooms",value:String(property.bathrooms)}:null,
    property.area!==null?{icon:Ruler,label:"Area",value:formatArea(property.area,property.area_unit)}:null,
    property.parking_spaces!==null?{icon:CarFront,label:"Parking",value:String(property.parking_spaces)}:null,
    property.floors!==null?{icon:Building2,label:"Floors",value:String(property.floors)}:null,
  ].filter(Boolean) as {icon:typeof BedDouble;label:string;value:string}[];
  const url=`${await getCurrentSiteUrl()}/properties/${property.slug}`;
  const whatsappNumber=tenant?.phone?.replace(/\D/g, "") || "";
  const jsonLd={"@context":"https://schema.org","@type":"Product",name:property.title,description:property.description||undefined,url,image:images.map(i=>i.image_url),offers:property.price!==null?{"@type":"Offer",price:property.price,priceCurrency:property.currency,availability:"https://schema.org/InStock"}:undefined,category:property.property_type,brand:tenant?{"@type":"Organization",name:tenant.name}:undefined};
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(jsonLd).replace(/</g,"\\u003c")}} />
      <section className="bg-sand py-7"><div className="container-shell"><Link href="/properties" className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft size={16}/>Back to properties</Link></div></section>
      <section className="container-shell py-9 sm:py-12"><div className="grid gap-10 lg:grid-cols-[1.5fr_.7fr]">
        <div className="min-w-0"><div className="grid gap-3 sm:grid-cols-2">{images.length?images.slice(0,5).map((image,index)=><div key={image.id} className={`relative overflow-hidden rounded-2xl bg-sand ${index===0?"aspect-[1.3/1] sm:col-span-2":"aspect-[1.4/1]"}`}><Image src={image.image_url} alt={image.alt_text||property.title} fill sizes={index===0?"(max-width: 1024px) 100vw, 65vw":"(max-width: 1024px) 50vw, 32vw"} className="object-cover" priority={index===0}/></div>):<div className="flex aspect-[1.5/1] items-center justify-center rounded-3xl bg-sand text-sm text-muted sm:col-span-2">No property images have been added.</div>}</div>
          <div className="mt-9"><div className="flex flex-wrap gap-2"><span className="rounded-full bg-sand px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-ink">For {titleCase(property.listing_type)}</span><span className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-muted">{titleCase(property.property_category)}</span></div><h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{property.title}</h1><p className="mt-3 flex items-center gap-2 text-sm text-muted"><MapPin size={16}/>{[property.locality,property.city,property.state,property.country].filter(Boolean).join(", ")}</p><p className="mt-6 font-display text-3xl font-semibold text-ink">{formatCurrency(property.price,property.currency)}</p></div>
          {detailItems.length>0&&<div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">{detailItems.map(({icon:Icon,label,value})=><div key={label} className="rounded-2xl border border-line bg-white p-4"><Icon size={18} className="text-gold-dark"/><p className="mt-3 text-xs text-muted">{label}</p><p className="mt-1 text-sm font-semibold text-ink">{value}</p></div>)}</div>}
          {property.description&&<div className="mt-10 border-t border-line pt-8"><h2 className="font-display text-2xl font-semibold text-ink">About this property</h2><p className="mt-4 whitespace-pre-line text-sm leading-8 text-muted">{property.description}</p></div>}
          {property.property_amenities?.length ? <div className="mt-8 border-t border-line pt-8"><h2 className="font-display text-2xl font-semibold text-ink">Amenities</h2><div className="mt-4 flex flex-wrap gap-2">{property.property_amenities.filter(item=>item.amenities).map(item=><span key={item.amenities!.id} className="rounded-full bg-sand px-4 py-2 text-xs font-semibold text-ink">{item.amenities!.name}</span>)}</div></div> : null}
          <div className="mt-8 grid gap-4 border-t border-line pt-8 sm:grid-cols-2"><div><p className="text-xs text-muted">Property type</p><p className="mt-1 font-semibold text-ink">{property.property_type}</p></div>{property.furnishing&&property.furnishing!=="not_applicable"&&<div><p className="text-xs text-muted">Furnishing</p><p className="mt-1 font-semibold text-ink">{titleCase(property.furnishing)}</p></div>}{property.availability&&<div><p className="text-xs text-muted">Availability</p><p className="mt-1 font-semibold text-ink">{property.availability}</p></div>}{property.property_code&&<div><p className="text-xs text-muted">Property reference</p><p className="mt-1 font-semibold text-ink">{property.property_code}</p></div>}</div>
          {property.latitude!==undefined&&property.latitude!==null&&property.longitude!==undefined&&property.longitude!==null&&<div className="mt-8 rounded-2xl border border-line p-5"><p className="font-semibold text-ink">Location</p><p className="mt-1 text-sm text-muted">Map coordinates supplied by the business.</p><a className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-ink underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${property.latitude},${property.longitude}`}>Open map <ArrowUpRight size={15}/></a></div>}
        </div>
        <aside className="h-fit rounded-3xl border border-line bg-white p-6 shadow-card lg:sticky lg:top-28"><p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Interested?</p><h2 className="mt-2 font-display text-2xl font-semibold text-ink">Ask about this property</h2><p className="mt-2 text-sm leading-6 text-muted">Share your details and the business can follow up with you.</p><div className="mt-6"><InquiryForm propertyId={property.id} propertyTitle={property.title}/></div>{tenant?.phone&&<a href={`tel:${tenant.phone}`} className="mt-5 flex items-center justify-center gap-2 text-sm font-semibold text-ink"><CalendarDays size={16}/>Call {tenant.phone}</a>}{tenant?.phone&&whatsappNumber&&<a href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Hello, I am interested in ${property.title} (${url})`)}`} target="_blank" rel="noreferrer" className="mt-3 flex items-center justify-center gap-2 text-sm font-semibold text-ink"><MessageCircle size={16}/>WhatsApp the business</a>}<a href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`${property.title} ${url}`)}`} target="_blank" rel="noreferrer" className="mt-3 flex items-center justify-center gap-2 text-sm font-semibold text-muted"><Share2 size={15}/>Share this property</a></aside>
      </div></section>
      {related.length>0&&<section className="bg-sand section-pad"><div className="container-shell"><SectionHeading eyebrow="Keep exploring" title="Similar properties"/><div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">{related.map(item=><PropertyCard key={item.id} property={item}/>)}</div></div></section>}
    </>
  );
}
