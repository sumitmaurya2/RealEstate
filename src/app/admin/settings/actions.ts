"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";

const settingsSchema=z.object({
  name:z.string().trim().min(2).max(140),
  logo_url:z.union([z.string().url().max(500),z.literal("")]).optional(),
  phone:z.string().trim().max(40).optional(),
  timezone:z.string().trim().min(3).max(64),
  email:z.union([z.string().email().max(254),z.literal("")]).optional(),
  address:z.string().trim().max(400).optional(),
  hero_title:z.string().trim().max(160).optional(),
  hero_description:z.string().trim().max(500).optional(),
  services:z.string().max(1000).optional(),
  seo_title:z.string().trim().max(160).optional(),
  seo_description:z.string().trim().max(320).optional(),
});

export async function updateBusinessSettings(formData:FormData){
  const {supabase,tenant}=await requireAdmin(["business_owner","business_admin"]);
  const parsed=settingsSchema.safeParse(Object.fromEntries(formData.entries()));
  if(!parsed.success)redirect(`/admin/settings?error=${encodeURIComponent(parsed.error.issues[0]?.message||"Invalid settings")}`);
  const value=parsed.data;
  try { new Intl.DateTimeFormat("en", { timeZone: value.timezone }).format(new Date()); }
  catch { redirect("/admin/settings?error=Choose+a+valid+IANA+time+zone"); }
  const websiteSettings={
    hero_title:value.hero_title||null,
    hero_description:value.hero_description||null,
    services:(value.services||"").split(",").map(item=>item.trim()).filter(Boolean).slice(0,20),
  };
  const {error}=await supabase.from("tenants").update({
    name:value.name,
    logo_url:value.logo_url||null,
    phone:value.phone||null,
    email:value.email||null,
    address:value.address||null,
    timezone:value.timezone,
    website_settings:websiteSettings,
    seo_settings:{title:value.seo_title||null,description:value.seo_description||null},
  }).eq("id",tenant.id);
  if(error)redirect(`/admin/settings?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/");revalidatePath("/about");revalidatePath("/contact");
  redirect("/admin/settings?saved=1");
}
