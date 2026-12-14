"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const settingsSchema = z.object({
  is_enabled: z.boolean(),
  assistant_name: z.string().trim().min(2).max(60),
  welcome_message: z.string().trim().min(5).max(500),
  business_instructions: z.string().max(5000),
  human_handover_enabled: z.boolean(),
  human_handover_message: z.string().trim().min(5).max(500),
  handover_email: z.union([z.string().trim().email().max(254), z.literal("")]),
  max_messages_per_hour: z.number().int().min(5).max(300),
  conversation_retention_days: z.number().int().min(30).max(730),
});

export async function updateAiAssistantSettings(formData: FormData) {
  const { supabase, tenant, user } = await requireManager();
  const parsed = settingsSchema.safeParse({
    is_enabled: formData.get("is_enabled") === "on",
    assistant_name: formData.get("assistant_name"),
    welcome_message: formData.get("welcome_message"),
    business_instructions: formData.get("business_instructions") || "",
    human_handover_enabled: formData.get("human_handover_enabled") === "on",
    human_handover_message: formData.get("human_handover_message"),
    handover_email: formData.get("handover_email") || "",
    max_messages_per_hour: Number(formData.get("max_messages_per_hour")),
    conversation_retention_days: Number(formData.get("conversation_retention_days")),
  });
  if (!parsed.success) redirect(`/admin/ai-assistant?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Check assistant settings")}`);
  const value = parsed.data;
  const { error } = await supabase.from("ai_assistant_settings").upsert({
    tenant_id: tenant.id,
    ...value,
    handover_email: value.handover_email || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "tenant_id" });
  if (error) redirect(`/admin/ai-assistant?error=${encodeURIComponent(error.message)}`);
  const admin = createAdminClient();
  await admin.from("audit_logs").insert({
    tenant_id: tenant.id,
    actor_user_id: user.id,
    action: "ai_assistant.settings_updated",
    entity_type: "ai_assistant_settings",
    metadata: { enabled: value.is_enabled, handover_enabled: value.human_handover_enabled },
  });
  revalidatePath("/admin/ai-assistant");
  revalidatePath("/");
  redirect("/admin/ai-assistant?saved=1");
}

export async function closeAiConversation(formData: FormData) {
  const { tenant, user } = await requireManager();
  const conversationId = String(formData.get("conversation_id") || "");
  if (!/^[0-9a-f-]{36}$/i.test(conversationId)) redirect("/admin/ai-assistant?error=Invalid+conversation");
  // Conversation records are intentionally service-role-only; membership is verified above.
  const admin = createAdminClient();
  const { error } = await admin.from("ai_conversations").update({ status: "closed" })
    .eq("tenant_id", tenant.id).eq("id", conversationId);
  if (error) redirect(`/admin/ai-assistant?error=${encodeURIComponent(error.message)}`);
  await admin.from("audit_logs").insert({
    tenant_id: tenant.id, actor_user_id: user.id, action: "ai_conversation.closed",
    entity_type: "ai_conversation", entity_id: conversationId,
  });
  revalidatePath("/admin/ai-assistant");
  redirect("/admin/ai-assistant?closed=1");
}
