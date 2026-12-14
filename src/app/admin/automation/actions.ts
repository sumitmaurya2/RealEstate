"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireManager } from "@/lib/auth";

const eventKeys = ["lead.created","lead.assigned","lead.stage_changed","task.created","task.assigned","task.completed","site_visit.scheduled","site_visit.changed"] as const;
const schema = z.object({
  name: z.string().trim().min(2).max(120),
  trigger_event: z.enum(eventKeys),
  action_type: z.enum(["notify_assignee_or_managers","notify_assignee","notify_task_assignee","create_task","send_email_template","send_whatsapp_template"]),
  task_title: z.string().trim().max(160).optional(),
  template_key: z.string().trim().toLowerCase().optional().refine((value) => !value || /^[a-z0-9_]{2,80}$/.test(value), "Enter a valid template key"),
  due_in_minutes: z.coerce.number().int().min(5).max(10080).optional(),
});

export async function toggleAutomationRule(formData: FormData) {
  const { supabase, tenant } = await requireManager();
  const id = String(formData.get("rule_id") || "");
  const enabled = formData.get("is_enabled") === "true";
  const { error } = await supabase.from("automation_rules").update({ is_enabled: enabled })
    .eq("tenant_id", tenant.id).eq("id", id);
  if (error) redirect(`/admin/automation?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/automation");
  redirect("/admin/automation?saved=1");
}

export async function createAutomationRule(formData: FormData) {
  const { supabase, tenant, user } = await requireManager();
  const parsed = schema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect(`/admin/automation?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid automation rule")}`);
  const value = parsed.data;
  if (["send_email_template", "send_whatsapp_template"].includes(value.action_type) && !value.template_key) {
    redirect(`/admin/automation?error=${encodeURIComponent("Enter the key of an active tenant message template")}`);
  }
  const ruleKey = value.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) + "_" + Math.random().toString(36).slice(2, 7);
  const action = value.action_type === "create_task"
    ? { type: "create_task", title: value.task_title || "Follow up with new lead", due_in_minutes: value.due_in_minutes || 30, task_type: "follow_up", priority: "normal" }
    : ["send_email_template", "send_whatsapp_template"].includes(value.action_type)
      ? { type: value.action_type, template_key: value.template_key }
      : { type: value.action_type };
  const { error } = await supabase.from("automation_rules").insert({
    tenant_id: tenant.id,
    rule_key: ruleKey,
    name: value.name,
    trigger_event: value.trigger_event,
    actions: [action],
    created_by: user.id,
  });
  if (error) redirect(`/admin/automation?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/automation");
  redirect("/admin/automation?created=1");
}

export async function deleteAutomationRule(formData: FormData) {
  const { supabase, tenant } = await requireManager();
  const id = String(formData.get("rule_id") || "");
  const { error } = await supabase.from("automation_rules").delete().eq("tenant_id", tenant.id).eq("id", id);
  if (error) redirect(`/admin/automation?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/automation");
  redirect("/admin/automation?deleted=1");
}
