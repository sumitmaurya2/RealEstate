"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";

export async function markNotificationRead(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin();
  const id = String(formData.get("notification_id") || "");
  if (!id) redirect("/admin/notifications?error=Missing+notification");
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() })
    .eq("tenant_id", tenant.id).eq("recipient_user_id", user.id).eq("id", id).is("read_at", null);
  if (error) redirect(`/admin/notifications?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/notifications");
  revalidatePath("/admin");
}

export async function markAllNotificationsRead() {
  const { supabase, tenant, user } = await requireAdmin();
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() })
    .eq("tenant_id", tenant.id).eq("recipient_user_id", user.id).is("read_at", null);
  if (error) redirect(`/admin/notifications?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/notifications");
  revalidatePath("/admin");
}
