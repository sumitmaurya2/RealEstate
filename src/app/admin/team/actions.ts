"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const inviteSchema = z.object({
  email: z.string().trim().email().max(254),
  full_name: z.string().trim().min(2).max(120),
  role: z.enum(["business_admin", "manager", "agent"]),
});

export async function inviteTeamMember(formData: FormData) {
  const { supabase, tenant, membership } = await requireAdmin(["business_owner", "business_admin"]);
  const parsed = inviteSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect(`/admin/team?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid invitation")}`);
  if (parsed.data.role === "business_admin" && membership.role !== "business_owner") {
    redirect("/admin/team?error=Only+the+business+owner+can+invite+another+business+admin");
  }

  let userId: string | undefined;
  let failure: string | null = null;
  try {
    const admin = createAdminClient();
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(parsed.data.email, {
      data: { full_name: parsed.data.full_name },
      redirectTo: `${siteUrl}/auth/callback?next=%2Fadmin`,
    });
    userId = invited.user?.id;
    if (!userId && inviteError) {
      // The admin API is paginated; walk pages to resolve an existing account without assuming it is in page one.
      let page = 1;
      while (!userId) {
        const { data: usersPage, error: listError } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (listError) { failure = listError.message; break; }
        userId = usersPage.users.find((account) => account.email?.toLowerCase() === parsed.data.email.toLowerCase())?.id;
        if (userId || usersPage.users.length < 1000) break;
        page += 1;
      }
      if (!userId && !failure) failure = inviteError.message;
    }
  } catch (error) {
    failure = error instanceof Error ? error.message : "Unable to send the invitation";
  }
  if (!failure && !userId) failure = "Unable to resolve the invited account";
  if (!failure && userId) {
    const { data: existingMembership, error: membershipReadError } = await supabase.from("tenant_memberships").select("user_id").eq("tenant_id", tenant.id).eq("user_id", userId).maybeSingle();
    if (membershipReadError) failure = membershipReadError.message;
    else if (existingMembership) failure = "This account already has a membership in this workspace. Update it from the team roster instead.";
    else {
      const { error } = await supabase.from("tenant_memberships").insert({
        tenant_id: tenant.id,
        user_id: userId,
        role: parsed.data.role,
        is_active: true,
      });
      if (error) failure = error.message;
    }
  }
  if (failure) redirect(`/admin/team?error=${encodeURIComponent(failure)}`);
  revalidatePath("/admin/team");
  redirect("/admin/team?invited=1");
}

export async function updateTeamMembership(formData: FormData) {
  const { supabase, tenant, user, membership } = await requireAdmin(["business_owner", "business_admin"]);
  const userId = String(formData.get("user_id") || "");
  const role = String(formData.get("role") || "");
  const active = String(formData.get("is_active") || "true") === "true";
  if (!userId || userId === user.id) redirect("/admin/team?error=You+cannot+change+your+own+membership+here");
  if (!["business_admin", "manager", "agent"].includes(role)) redirect("/admin/team?error=Invalid+team+role");
  if (role === "business_admin" && membership.role !== "business_owner") redirect("/admin/team?error=Only+the+owner+can+assign+business+admin+role");
  const { data: targetMembership, error: targetError } = await supabase.from("tenant_memberships").select("role").eq("tenant_id", tenant.id).eq("user_id", userId).maybeSingle();
  if (targetError || !targetMembership) redirect("/admin/team?error=Workspace+membership+not+found");
  if (targetMembership.role === "business_owner") redirect("/admin/team?error=The+business+owner+membership+cannot+be+changed");
  if (targetMembership.role === "business_admin" && membership.role !== "business_owner") redirect("/admin/team?error=Only+the+owner+can+change+a+business+admin+membership");

  const { error } = await supabase.from("tenant_memberships").update({ role, is_active: active })
    .eq("tenant_id", tenant.id).eq("user_id", userId);
  if (error) redirect(`/admin/team?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/team");
  redirect("/admin/team?updated=1");
}
