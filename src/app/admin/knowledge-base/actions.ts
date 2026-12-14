"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireManager } from "@/lib/auth";

const knowledgeSchema = z.object({
  title: z.string().trim().min(2).max(180),
  category: z.enum(["business", "services", "locations", "policies", "buying", "renting", "fees", "general"]),
  content: z.string().trim().min(5).max(8000),
  is_published: z.boolean(),
});

function parse(formData: FormData) {
  return knowledgeSchema.safeParse({
    title: formData.get("title"),
    category: formData.get("category"),
    content: formData.get("content"),
    is_published: formData.get("is_published") === "on",
  });
}

export async function createKnowledgeEntry(formData: FormData) {
  const { supabase, tenant, user } = await requireManager();
  const result = parse(formData);
  if (!result.success) redirect(`/admin/knowledge-base?error=${encodeURIComponent(result.error.issues[0]?.message || "Invalid knowledge entry")}`);
  const { error } = await supabase.from("ai_knowledge_entries").insert({
    tenant_id: tenant.id, ...result.data, created_by: user.id, updated_by: user.id,
  });
  if (error) redirect(`/admin/knowledge-base?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/knowledge-base");
  redirect("/admin/knowledge-base?saved=1");
}

export async function updateKnowledgeEntry(formData: FormData) {
  const { supabase, tenant, user } = await requireManager();
  const id = String(formData.get("entry_id") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/admin/knowledge-base?error=Invalid+entry");
  const result = parse(formData);
  if (!result.success) redirect(`/admin/knowledge-base?error=${encodeURIComponent(result.error.issues[0]?.message || "Invalid knowledge entry")}`);
  const { error } = await supabase.from("ai_knowledge_entries").update({ ...result.data, updated_by: user.id })
    .eq("tenant_id", tenant.id).eq("id", id);
  if (error) redirect(`/admin/knowledge-base?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/knowledge-base");
  redirect("/admin/knowledge-base?saved=1");
}

export async function deleteKnowledgeEntry(formData: FormData) {
  const { supabase, tenant } = await requireManager();
  const id = String(formData.get("entry_id") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/admin/knowledge-base?error=Invalid+entry");
  const { error } = await supabase.from("ai_knowledge_entries").delete().eq("tenant_id", tenant.id).eq("id", id);
  if (error) redirect(`/admin/knowledge-base?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/knowledge-base");
  redirect("/admin/knowledge-base?deleted=1");
}
