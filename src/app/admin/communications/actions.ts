"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireManager } from "@/lib/auth";

const templateSchema = z.object({
  template_key: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{2,80}$/),
  name: z.string().trim().min(2).max(120),
  channel: z.enum(["email", "whatsapp"]),
  category: z.enum(["utility", "marketing", "authentication"]),
  subject: z.string().max(200).optional(),
  body: z.string().min(1).max(10000),
  provider_template_name: z.string().trim().max(100).optional(),
  language_code: z.string().trim().min(2).max(12),
  whatsapp_body_parameters: z.string().max(300).optional(),
});

export async function saveMessageTemplate(formData: FormData) {
  const { supabase, tenant, user } = await requireManager();
  const parsed = templateSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect(`/admin/communications/templates?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid template")}`);
  const value = parsed.data;
  const supportedParameters = new Set(["name", "business_name", "property_title", "scheduled_at"]);
  const whatsappBodyParameters = (value.whatsapp_body_parameters || "name").split(",").map((part) => part.trim()).filter(Boolean);
  if (value.channel === "whatsapp" && (whatsappBodyParameters.length < 1 || whatsappBodyParameters.length > 10 || whatsappBodyParameters.some((part) => !supportedParameters.has(part)))) {
    redirect(`/admin/communications/templates?error=${encodeURIComponent("WhatsApp parameters must be a comma-separated list of name, business_name, property_title or scheduled_at (up to 10)")}`);
  }
  const { error } = await supabase.from("message_templates").upsert({
    tenant_id: tenant.id,
    template_key: value.template_key,
    name: value.name,
    channel: value.channel,
    category: value.category,
    subject: value.channel === "email" ? value.subject || null : null,
    body: value.body,
    provider_template_name: value.channel === "whatsapp" ? value.provider_template_name || null : null,
    language_code: value.language_code,
    whatsapp_body_parameters: value.channel === "whatsapp" ? whatsappBodyParameters : ["name"],
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  }, { onConflict: "tenant_id,template_key" });
  if (error) redirect(`/admin/communications/templates?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/communications/templates");
  redirect("/admin/communications/templates?saved=1");
}

export async function toggleMessageTemplate(formData: FormData) {
  const { supabase, tenant } = await requireManager();
  const id = String(formData.get("template_id") || "");
  const enabled = formData.get("is_active") === "true";
  const { error } = await supabase.from("message_templates").update({ is_active: enabled })
    .eq("tenant_id", tenant.id).eq("id", id);
  if (error) redirect(`/admin/communications/templates?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/communications/templates");
  redirect("/admin/communications/templates?saved=1");
}
