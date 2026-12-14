"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";

const resendSchema = z.object({
  from_name: z.string().trim().max(120),
  from_email: z.string().trim().email().max(254),
  is_enabled: z.boolean(),
});
const whatsappSchema = z.object({
  phone_number_id: z.string().trim().regex(/^\d{6,30}$/),
  business_account_id: z.string().trim().max(40),
  api_version: z.string().trim().regex(/^v\d+\.\d+$/),
  is_enabled: z.boolean(),
});

export async function saveIntegrationSettings(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin(["business_owner", "business_admin"]);
  const provider = String(formData.get("provider") || "");
  if (provider === "resend") {
    const parsed = resendSchema.safeParse({ from_name: formData.get("from_name"), from_email: formData.get("from_email"), is_enabled: formData.get("is_enabled") === "on" });
    if (!parsed.success) redirect(`/admin/integrations?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid email settings")}`);
    const secretReference = `TENANT_${tenant.id.replaceAll("-", "").toUpperCase()}_RESEND_API_KEY`;
    if (parsed.data.is_enabled && !process.env[secretReference] && !process.env.RESEND_API_KEY) redirect(`/admin/integrations?error=${encodeURIComponent(`Set ${secretReference} or RESEND_API_KEY in the server environment before enabling email`)}`);
    const { error } = await supabase.from("integration_settings").upsert({
      tenant_id: tenant.id, provider, is_enabled: parsed.data.is_enabled, secret_reference: secretReference,
      public_config: { from_name: parsed.data.from_name, from_email: parsed.data.from_email },
      updated_by: user.id, updated_at: new Date().toISOString(),
    }, { onConflict: "tenant_id,provider" });
    if (error) redirect(`/admin/integrations?error=${encodeURIComponent(error.message)}`);
  } else if (provider === "whatsapp_cloud") {
    const parsed = whatsappSchema.safeParse({ phone_number_id: formData.get("phone_number_id"), business_account_id: formData.get("business_account_id"), api_version: formData.get("api_version"), is_enabled: formData.get("is_enabled") === "on" });
    if (!parsed.success) redirect(`/admin/integrations?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid WhatsApp settings")}`);
    const secretReference = `TENANT_${tenant.id.replaceAll("-", "").toUpperCase()}_WHATSAPP_ACCESS_TOKEN`;
    if (parsed.data.is_enabled && ((!process.env[secretReference] && !process.env.WHATSAPP_ACCESS_TOKEN) || !process.env.WHATSAPP_APP_SECRET || !process.env.WHATSAPP_VERIFY_TOKEN)) redirect(`/admin/integrations?error=${encodeURIComponent(`Set ${secretReference} (or WHATSAPP_ACCESS_TOKEN), WHATSAPP_APP_SECRET and WHATSAPP_VERIFY_TOKEN in the server environment`)}`);
    const { error } = await supabase.from("integration_settings").upsert({
      tenant_id: tenant.id, provider, is_enabled: parsed.data.is_enabled, secret_reference: secretReference,
      public_config: { phone_number_id: parsed.data.phone_number_id, business_account_id: parsed.data.business_account_id, api_version: parsed.data.api_version },
      updated_by: user.id, updated_at: new Date().toISOString(),
    }, { onConflict: "tenant_id,provider" });
    if (error) redirect(`/admin/integrations?error=${encodeURIComponent(error.message)}`);
  } else {
    redirect("/admin/integrations?error=Unknown+provider");
  }
  revalidatePath("/admin/integrations");
  redirect("/admin/integrations?saved=1");
}
