"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireManager } from "@/lib/auth";

const stageSchema = z.object({
  label: z.string().trim().min(2).max(60),
  sort_order: z.coerce.number().int().min(0).max(10000),
});
const newStageSchema = stageSchema.extend({
  stage_key: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{2,40}$/),
});

export async function createPipelineStage(formData: FormData) {
  const { supabase, tenant } = await requireManager();
  const parsed = newStageSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect(`/admin/pipeline/settings?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid stage")}`);
  const { error } = await supabase.from("lead_pipeline_stages").insert({ tenant_id: tenant.id, ...parsed.data });
  if (error) redirect(`/admin/pipeline/settings?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/pipeline"); revalidatePath("/admin/leads");
  redirect("/admin/pipeline/settings?created=1");
}

export async function updatePipelineStage(formData: FormData) {
  const { supabase, tenant } = await requireManager();
  const stageKey = String(formData.get("stage_key") || "");
  const parsed = stageSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect(`/admin/pipeline/settings?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid stage")}`);
  const { error } = await supabase.from("lead_pipeline_stages").update(parsed.data).eq("tenant_id", tenant.id).eq("stage_key", stageKey);
  if (error) redirect(`/admin/pipeline/settings?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/pipeline"); revalidatePath("/admin/leads");
  redirect("/admin/pipeline/settings?updated=1");
}

export async function deactivatePipelineStage(formData: FormData) {
  const { supabase, tenant } = await requireManager();
  const stageKey = String(formData.get("stage_key") || "");
  const [{ count }, { data: stage }] = await Promise.all([
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("tenant_id", tenant.id).eq("stage_key", stageKey),
    supabase.from("lead_pipeline_stages").select("is_won,is_lost").eq("tenant_id", tenant.id).eq("stage_key", stageKey).single(),
  ]);
  if (!stage) redirect("/admin/pipeline/settings?error=Stage+not+found");
  if ((count || 0) > 0) redirect("/admin/pipeline/settings?error=Move+all+leads+out+of+this+stage+before+deactivating+it");
  if (stage.is_won || stage.is_lost) redirect("/admin/pipeline/settings?error=The+won+and+lost+stages+cannot+be+deactivated");
  const { error } = await supabase.from("lead_pipeline_stages").update({ is_active: false }).eq("tenant_id", tenant.id).eq("stage_key", stageKey);
  if (error) redirect(`/admin/pipeline/settings?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/pipeline"); revalidatePath("/admin/leads");
  redirect("/admin/pipeline/settings?updated=1");
}
