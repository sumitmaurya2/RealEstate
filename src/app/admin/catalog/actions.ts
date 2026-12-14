"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireManager } from "@/lib/auth";

const locationSchema=z.object({name:z.string().trim().min(2).max(120),city:z.string().trim().max(100).optional(),state:z.string().trim().max(100).optional(),country:z.string().trim().min(2).max(100),is_active:z.boolean()});
const amenitySchema=z.object({name:z.string().trim().min(2).max(80)});
function refresh(){revalidatePath("/");revalidatePath("/locations");revalidatePath("/properties");}

export async function createLocation(formData:FormData){const {supabase,tenant}=await requireManager();const parsed=locationSchema.safeParse({name:formData.get("name"),city:formData.get("city"),state:formData.get("state"),country:formData.get("country")||"India",is_active:formData.get("is_active")==="on"});if(!parsed.success)redirect(`/admin/catalog?error=${encodeURIComponent(parsed.error.issues[0]?.message||"Invalid location")}`);const {error}=await supabase.from("locations").insert({...parsed.data,tenant_id:tenant.id});if(error)redirect(`/admin/catalog?error=${encodeURIComponent(error.message)}`);refresh();redirect("/admin/catalog?saved=1");}
export async function updateLocation(id:string,formData:FormData){const {supabase,tenant}=await requireManager();const parsed=locationSchema.safeParse({name:formData.get("name"),city:formData.get("city"),state:formData.get("state"),country:formData.get("country")||"India",is_active:formData.get("is_active")==="on"});if(!parsed.success)redirect(`/admin/catalog?error=${encodeURIComponent(parsed.error.issues[0]?.message||"Invalid location")}`);const {error}=await supabase.from("locations").update(parsed.data).eq("id",id).eq("tenant_id",tenant.id);if(error)redirect(`/admin/catalog?error=${encodeURIComponent(error.message)}`);refresh();redirect("/admin/catalog?saved=1");}
export async function deleteLocation(id:string){const {supabase,tenant}=await requireManager();const {error}=await supabase.from("locations").delete().eq("id",id).eq("tenant_id",tenant.id);if(error)throw new Error("Unable to delete location.");refresh();}
export async function createAmenity(formData:FormData){const {supabase,tenant}=await requireManager();const parsed=amenitySchema.safeParse({name:formData.get("name")});if(!parsed.success)redirect(`/admin/catalog?error=${encodeURIComponent(parsed.error.issues[0]?.message||"Invalid amenity")}`);const {error}=await supabase.from("amenities").upsert({tenant_id:tenant.id,name:parsed.data.name},{onConflict:"tenant_id,name"});if(error)redirect(`/admin/catalog?error=${encodeURIComponent(error.message)}`);refresh();redirect("/admin/catalog?saved=1");}
export async function deleteAmenity(id:string){const {supabase,tenant}=await requireManager();const {error}=await supabase.from("amenities").delete().eq("id",id).eq("tenant_id",tenant.id);if(error)throw new Error("Unable to delete amenity.");refresh();}
