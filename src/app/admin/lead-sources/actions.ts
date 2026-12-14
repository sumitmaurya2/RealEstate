"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireManager } from "@/lib/auth";

const sourceSchema = z.object({
  source_key: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{2,40}$/),
  label: z.string().trim().min(2).max(60),
  sort_order: z.coerce.number().int().min(0).max(10000),
});

export async function createLeadSource(formData: FormData) {
  const { supabase, tenant } = await requireManager();
  const parsed = sourceSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect(`/admin/lead-sources?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid lead source")}`);
  const { error } = await supabase.from("lead_sources").insert({ tenant_id: tenant.id, ...parsed.data });
  if (error) redirect(`/admin/lead-sources?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/lead-sources"); revalidatePath("/admin/leads");
  redirect("/admin/lead-sources?updated=1");
}

export async function updateLeadSource(formData: FormData) {
  const { supabase, tenant } = await requireManager();
  const sourceKey = String(formData.get("source_key") || "");
  const label = String(formData.get("label") || "").trim();
  const sortOrder = Number(formData.get("sort_order") || 0);
  const active = String(formData.get("is_active") || "true") === "true";
  if (label.length < 2 || label.length > 60 || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) redirect("/admin/lead-sources?error=Invalid+lead+source+details");
  const { error } = await supabase.from("lead_sources").update({ label, sort_order: sortOrder, is_active: active }).eq("tenant_id", tenant.id).eq("source_key", sourceKey);
  if (error) redirect(`/admin/lead-sources?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/lead-sources"); revalidatePath("/admin/leads");
  redirect("/admin/lead-sources?updated=1");
}
