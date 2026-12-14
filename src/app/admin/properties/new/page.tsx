import Link from "next/link";
import { PropertyForm } from "@/components/admin/property-form";
import { requireManager } from "@/lib/auth";

export default async function NewPropertyPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [{ supabase, tenant }, params] = await Promise.all([requireManager(), searchParams]);
  const { data: members } = await supabase.from("tenant_memberships").select("user_id,role").eq("tenant_id", tenant.id).eq("is_active", true);
  const ids = (members || []).map((member: { user_id: string }) => member.user_id);
  const { data: profiles } = ids.length ? await supabase.from("profiles").select("id,full_name").in("id", ids) : { data: [] as { id: string; full_name: string | null }[] };
  const profileMap = new Map((profiles || []).map((profile: { id: string; full_name: string | null }) => [profile.id, profile.full_name]));
  const agents = (members || []).map((member: { user_id: string; role: string }) => ({ user_id: member.user_id, role: member.role, full_name: profileMap.get(member.user_id) || null }));
  return <div><Link href="/admin/properties" className="text-sm font-semibold text-muted hover:text-ink">← Back to properties</Link><h1 className="mt-4 font-display text-3xl font-semibold text-ink">Add property</h1><p className="mt-2 text-sm text-muted">Enter the verified property information. You can add photos after saving.</p>{params.error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{params.error}</p>}<div className="mt-7"><PropertyForm agents={agents}/></div></div>;
}
