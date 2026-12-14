import { redirect } from "next/navigation";
import { requireTenantMembership } from "@/lib/tenant";

export async function requireAdmin(allowedRoles = ["business_owner", "business_admin", "manager", "agent"]) {
  const context = await requireTenantMembership(allowedRoles);
  if (!context.user) redirect("/auth/login?next=/admin");
  if (!context.tenant || !context.membership) redirect("/auth/login?error=workspace_access");
  return context as typeof context & { user: NonNullable<typeof context.user>; tenant: NonNullable<typeof context.tenant>; membership: NonNullable<typeof context.membership> };
}

export async function requireManager() {
  return requireAdmin(["business_owner", "business_admin", "manager"]);
}
