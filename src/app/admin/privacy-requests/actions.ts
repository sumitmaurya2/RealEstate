"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";

const updateSchema = z.object({
  request_id: z.string().uuid(),
  status: z.enum(["submitted", "needs_information", "in_progress", "fulfilled", "rejected"]),
  identity_verified: z.enum(["on", "off"]).optional(),
  identity_verification_method: z.string().trim().max(80).optional(),
  resolution_note: z.string().trim().max(3000).optional(),
});

export async function updatePrivacyRequest(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin(["business_owner", "business_admin", "manager"]);
  const parsed = updateSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect(`/admin/privacy-requests?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid update")}`);
  const value = parsed.data;
  const { data: current, error: readError } = await supabase
    .from("privacy_requests")
    .select("id,identity_verified_at")
    .eq("tenant_id", tenant.id)
    .eq("id", value.request_id)
    .maybeSingle();
  if (readError || !current) redirect("/admin/privacy-requests?error=Request+not+found");

  const verifiedNow = value.identity_verified === "on";
  const isVerified = Boolean(current.identity_verified_at) || verifiedNow;
  const method = current.identity_verified_at ? undefined : (value.identity_verification_method || "").trim();
  if (verifiedNow && !method) redirect("/admin/privacy-requests?error=Record+the+identity+verification+method");
  if (["fulfilled", "rejected"].includes(value.status) && !isVerified) {
    redirect("/admin/privacy-requests?error=Verify+the+requester+identity+before+closing+the+request");
  }

  const { error } = await supabase.from("privacy_requests").update({
    status: value.status,
    identity_verified_at: current.identity_verified_at || (verifiedNow ? new Date().toISOString() : null),
    identity_verification_method: current.identity_verified_at ? undefined : (verifiedNow ? method : null),
    resolution_note: value.resolution_note || null,
    handled_by: user.id,
  }).eq("tenant_id", tenant.id).eq("id", value.request_id);
  if (error) redirect(`/admin/privacy-requests?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/privacy-requests");
  redirect("/admin/privacy-requests?updated=1");
}
