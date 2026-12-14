"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";

const EVENT_TYPES = ["new_lead","lead_assigned","lead_stage_changed","follow_up_due","follow_up_overdue","task_assigned","task_due","site_visit_scheduled","site_visit_approaching","site_visit_changed","lead_converted","system"] as const;

export async function saveNotificationPreferences(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin();
  const eventPreferences = Object.fromEntries(EVENT_TYPES.map((event) => [event, formData.get(`event_${event}`) === "on"]));
  const { error } = await supabase.from("notification_preferences").upsert({
    tenant_id: tenant.id,
    user_id: user.id,
    in_app_enabled: formData.get("in_app_enabled") === "on",
    email_enabled: formData.get("email_enabled") === "on",
    whatsapp_enabled: false,
    event_preferences: eventPreferences,
    updated_at: new Date().toISOString(),
  }, { onConflict: "tenant_id,user_id" });
  if (error) redirect(`/admin/notification-settings?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/notifications");
  redirect("/admin/notification-settings?saved=1");
}
