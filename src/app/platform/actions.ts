"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/platform-auth";

const tenantUpdateSchema = z.object({
  tenant_id: z.string().uuid(),
  is_active: z.enum(["true", "false"]),
  website_enabled: z.enum(["true", "false"]),
});

export async function updatePlatformTenant(formData: FormData) {
  const { user, admin } = await requirePlatformAdmin();
  const parsed = tenantUpdateSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect(`/platform/tenants?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid workspace update")}`);

  const changes = { is_active: parsed.data.is_active === "true", website_enabled: parsed.data.website_enabled === "true" };
  const { data: before, error: readError } = await admin.from("tenants").select("id,name,is_active,website_enabled").eq("id", parsed.data.tenant_id).maybeSingle();
  if (readError || !before) redirect("/platform/tenants?error=Workspace+not+found");
  const { error } = await admin.from("tenants").update(changes).eq("id", parsed.data.tenant_id);
  if (error) redirect(`/platform/tenants?error=${encodeURIComponent(error.message)}`);
  await admin.from("audit_logs").insert({
    tenant_id: parsed.data.tenant_id,
    actor_user_id: user.id,
    action: "platform_workspace_updated",
    entity_type: "tenant",
    entity_id: parsed.data.tenant_id,
    metadata: { previous: { is_active: before.is_active, website_enabled: before.website_enabled }, changes },
  });
  revalidatePath("/platform");
  revalidatePath("/platform/tenants");
  redirect("/platform/tenants?updated=1");
}
