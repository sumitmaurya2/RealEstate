"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { siteVisitSchema } from "@/lib/validation/crm";
import { localDateTimeToIso } from "@/lib/date-time";

export async function createSiteVisit(formData: FormData) {
  const { supabase, tenant, user, membership } = await requireAdmin();
  const parsed = siteVisitSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect(`/admin/site-visits?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid site visit")}`);
  const v = parsed.data;
  let scheduledAtIso = "";
  let endsAtIso: string | null = null;
  try { scheduledAtIso = localDateTimeToIso(v.scheduled_at, tenant.timezone || "Asia/Kolkata"); if (v.ends_at) endsAtIso = localDateTimeToIso(v.ends_at, tenant.timezone || "Asia/Kolkata"); } catch { redirect("/admin/site-visits?error=Enter+a+valid+visit+date+and+time"); }
  const canAssignOthers = ["business_owner", "business_admin", "manager"].includes(membership.role);
  const assignedTo = canAssignOthers ? (v.assigned_to || null) : user.id;
  if (assignedTo) {
    const { data: activeMember } = await supabase.from("tenant_memberships").select("user_id").eq("tenant_id", tenant.id).eq("user_id", assignedTo).eq("is_active", true).maybeSingle();
    if (!activeMember) redirect("/admin/site-visits?error=Choose+an+active+workspace+member");
  }
  if (assignedTo && assignedTo !== user.id) {
    const { data: linkedLead } = await supabase.from("leads").select("assigned_to").eq("tenant_id", tenant.id).eq("id", v.lead_id).maybeSingle();
    if (linkedLead?.assigned_to !== assignedTo) redirect("/admin/site-visits?error=Assign+the+lead+to+the+same+agent+before+assigning+its+visit");
  }
  const { data: selectedProperty } = await supabase.from("properties").select("id,status").eq("tenant_id", tenant.id).eq("id", v.property_id).maybeSingle();
  if (!selectedProperty || ["sold", "rented", "unavailable", "archived"].includes(selectedProperty.status)) redirect("/admin/site-visits?error=Choose+a+property+that+can+still+be+viewed");
  const { data: visit, error } = await supabase.from("site_visits").insert({
    tenant_id: tenant.id,
    lead_id: v.lead_id,
    property_id: v.property_id,
    assigned_to: assignedTo,
    scheduled_at: scheduledAtIso,
    ends_at: endsAtIso,
    meeting_location: v.meeting_location || null,
    internal_notes: v.internal_notes || null,
    status: "scheduled",
    created_by: user.id,
  }).select("id").single();
  if (error || !visit) redirect(`/admin/site-visits?error=${encodeURIComponent(error?.message || "Unable to schedule visit")}`);
  await supabase.from("lead_activities").insert({
    tenant_id: tenant.id, lead_id: v.lead_id, activity_type: "site_visit", subject: "Property visit scheduled",
    metadata: { visit_id: visit.id, property_id: v.property_id, scheduled_at: v.scheduled_at }, actor_user_id: user.id,
  });
  revalidatePath("/admin/site-visits"); revalidatePath("/admin/leads"); revalidatePath("/admin/pipeline");
  redirect("/admin/site-visits?created=1");
}

export async function updateSiteVisitStatus(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin();
  const visitId = String(formData.get("visit_id") || "");
  const status = String(formData.get("status") || "");
  const outcome = String(formData.get("outcome") || "").trim().slice(0, 1000);
  if (!["requested", "scheduled", "confirmed", "completed", "rescheduled", "cancelled", "no_show"].includes(status)) redirect("/admin/site-visits?error=Invalid+visit+status");
  const { data: existing, error: readError } = await supabase.from("site_visits").select("lead_id").eq("tenant_id", tenant.id).eq("id", visitId).single();
  if (readError || !existing) redirect("/admin/site-visits?error=Visit+not+found");
  const { error } = await supabase.from("site_visits").update({ status, outcome: outcome || null }).eq("tenant_id", tenant.id).eq("id", visitId);
  if (error) redirect(`/admin/site-visits?error=${encodeURIComponent(error.message)}`);
  await supabase.from("lead_activities").insert({ tenant_id: tenant.id, lead_id: existing.lead_id, activity_type: "site_visit", subject: `Site visit ${status.replaceAll("_", " ")}`, body: outcome || null, actor_user_id: user.id });
  revalidatePath("/admin/site-visits"); revalidatePath("/admin/leads"); revalidatePath(`/admin/leads/${existing.lead_id}`);
  redirect("/admin/site-visits?updated=1");
}

export async function rescheduleSiteVisit(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin();
  const visitId = String(formData.get("visit_id") || "");
  const scheduledAt = String(formData.get("scheduled_at") || "");
  const meetingLocation = String(formData.get("meeting_location") || "").trim().slice(0, 300);
  let scheduledAtIso = "";
  try { scheduledAtIso = localDateTimeToIso(scheduledAt, tenant.timezone || "Asia/Kolkata"); } catch { redirect("/admin/site-visits?error=Enter+a+valid+new+date+and+time"); }
  const { data: existing, error: readError } = await supabase.from("site_visits").select("lead_id,scheduled_at,ends_at").eq("tenant_id", tenant.id).eq("id", visitId).single();
  if (readError || !existing) redirect("/admin/site-visits?error=Visit+not+found");
  const oldEnd = existing.ends_at ? new Date(existing.ends_at).getTime() : null;
  const oldStart = new Date(existing.scheduled_at).getTime();
  const endsAt = oldEnd && oldEnd > oldStart ? new Date(new Date(scheduledAtIso).getTime() + (oldEnd - oldStart)).toISOString() : null;
  const { error } = await supabase.from("site_visits").update({ scheduled_at: scheduledAtIso, ends_at: endsAt, meeting_location: meetingLocation || null, status: "rescheduled" }).eq("tenant_id", tenant.id).eq("id", visitId);
  if (error) redirect(`/admin/site-visits?error=${encodeURIComponent(error.message)}`);
  await supabase.from("lead_activities").insert({ tenant_id: tenant.id, lead_id: existing.lead_id, activity_type: "site_visit", subject: "Site visit rescheduled", body: meetingLocation || null, actor_user_id: user.id });
  revalidatePath("/admin/site-visits"); revalidatePath("/admin/leads"); revalidatePath(`/admin/leads/${existing.lead_id}`);
  redirect("/admin/site-visits?updated=1");
}
