import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { supabase, tenant, membership, user } = await requireAdmin();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("tenant_id", tenant.id).eq("recipient_user_id", user.id).is("read_at", null);
  return <AdminSidebar businessName={tenant.name} role={membership.role} unreadCount={count || 0}>{children}</AdminSidebar>;
}
