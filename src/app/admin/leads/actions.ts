"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireManager } from "@/lib/auth";
import { activitySchema, leadSchema } from "@/lib/validation/crm";

function formObject(formData: FormData) {
  return Object.fromEntries(formData.entries());
}

export async function createLead(formData: FormData) {
  const { supabase, tenant, user, membership } = await requireAdmin();
  const parsed = leadSchema.safeParse(formObject(formData));
  if (!parsed.success) redirect(`/admin/leads/new?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Check the lead details")}`);
  const v = parsed.data;
  const { data: activeSource } = await supabase.from("lead_sources").select("source_key").eq("tenant_id", tenant.id).eq("source_key", v.source).eq("is_active", true).maybeSingle();
  if (!activeSource) redirect(`/admin/leads/new?error=${encodeURIComponent("Choose an active lead source")}`);
  const canAssign = ["business_owner", "business_admin", "manager"].includes(membership.role);
  const assignedTo = canAssign ? (v.assigned_to || null) : user.id;
  if (assignedTo) {
    const { data: activeMember } = await supabase.from("tenant_memberships").select("user_id").eq("tenant_id", tenant.id).eq("user_id", assignedTo).eq("is_active", true).maybeSingle();
    if (!activeMember) redirect(`/admin/leads/new?error=${encodeURIComponent("Choose an active member of this workspace")}`);
  }
  const { data: lead, error } = await supabase.from("leads").insert({
    tenant_id: tenant.id,
    name: v.name,
    phone: v.phone,
    email: v.email || null,
    source: v.source,
    source_detail: v.source_detail || null,
    listing_type: v.listing_type || null,
    preferred_location: v.preferred_location || null,
    budget_min: v.budget_min ?? null,
    budget_max: v.budget_max ?? null,
    property_category: v.property_category || null,
    property_type: v.property_type || null,
    bedrooms: v.bedrooms ?? null,
    requirements: v.requirements || null,
    move_timeline: v.move_timeline || null,
    priority: v.priority,
    assigned_to: assignedTo,
    created_by: user.id,
  }).select("id").single();
  if (error || !lead) redirect(`/admin/leads/new?error=${encodeURIComponent(error?.message || "Could not create lead")}`);
  if (v.interested_property_id) {
    const { error: interestError } = await supabase.from("lead_property_interest").insert({
      tenant_id: tenant.id, lead_id: lead.id, property_id: v.interested_property_id, added_by: user.id,
    });
    if (interestError) console.error("Lead created, but property association failed", interestError.message);
  }
  await supabase.from("lead_stage_history").insert({ tenant_id: tenant.id, lead_id: lead.id, from_stage_key: null, to_stage_key: "new_lead", changed_by: user.id, note: "Lead created manually" });
  await supabase.from("lead_activities").insert({
    tenant_id: tenant.id, lead_id: lead.id, activity_type: "system", subject: "Lead created manually", actor_user_id: user.id,
  });
  revalidatePath("/admin/leads");
  redirect(`/admin/leads/${lead.id}?created=1`);
}

export async function updateLeadDetails(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin();
  const leadId = String(formData.get("lead_id") || "");
  const parsed = leadSchema.safeParse(formObject(formData));
  if (!parsed.success) redirect(`/admin/leads/${leadId}?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Check the lead details")}`);
  const v = parsed.data;
  const { data: currentLead, error: readError } = await supabase.from("leads").select("source").eq("tenant_id", tenant.id).eq("id", leadId).maybeSingle();
  if (readError || !currentLead) redirect(`/admin/leads?error=${encodeURIComponent("Lead not found or access denied")}`);
  if (v.source !== currentLead.source) {
    const { data: activeSource } = await supabase.from("lead_sources").select("source_key").eq("tenant_id", tenant.id).eq("source_key", v.source).eq("is_active", true).maybeSingle();
    if (!activeSource) redirect(`/admin/leads/${leadId}?error=${encodeURIComponent("Choose an active lead source")}`);
  }
  const { error } = await supabase.from("leads").update({
    name: v.name, phone: v.phone, email: v.email || null, source: v.source,
    source_detail: v.source_detail || null, listing_type: v.listing_type || null,
    preferred_location: v.preferred_location || null, budget_min: v.budget_min ?? null,
    budget_max: v.budget_max ?? null, property_category: v.property_category || null,
    property_type: v.property_type || null, bedrooms: v.bedrooms ?? null,
    requirements: v.requirements || null, move_timeline: v.move_timeline || null,
    priority: v.priority,
  }).eq("tenant_id", tenant.id).eq("id", leadId);
  if (error) redirect(`/admin/leads/${leadId}?error=${encodeURIComponent(error.message)}`);
  await supabase.from("lead_activities").insert({ tenant_id: tenant.id, lead_id: leadId, activity_type: "system", subject: "Lead details updated", actor_user_id: user.id });
  revalidatePath("/admin/leads"); revalidatePath("/admin/pipeline"); revalidatePath(`/admin/leads/${leadId}`);
  redirect(`/admin/leads/${leadId}?saved=1`);
}

export async function updateLeadStage(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin();
  const leadId = String(formData.get("lead_id") || "");
  const stageKey = String(formData.get("stage_key") || "");
  const note = String(formData.get("note") || "").trim().slice(0, 500);
  const { data: lead, error: readError } = await supabase.from("leads").select("stage_key").eq("tenant_id", tenant.id).eq("id", leadId).single();
  if (readError || !lead) redirect(`/admin/leads?error=${encodeURIComponent("Lead not found or access denied")}`);
  if (lead.stage_key === stageKey) redirect(`/admin/leads/${leadId}`);
  const { data: stage, error: stageError } = await supabase.from("lead_pipeline_stages").select("stage_key,is_won,is_lost").eq("tenant_id", tenant.id).eq("stage_key", stageKey).eq("is_active", true).single();
  if (stageError || !stage) redirect(`/admin/leads/${leadId}?error=${encodeURIComponent("Choose an active pipeline stage")}`);
  const { error } = await supabase.from("leads").update({
    stage_key: stageKey,
    converted_at: stage.is_won ? new Date().toISOString() : null,
    lost_reason: stage.is_lost ? (note || "Not specified") : null,
  }).eq("tenant_id", tenant.id).eq("id", leadId);
  if (error) redirect(`/admin/leads/${leadId}?error=${encodeURIComponent(error.message)}`);
  await supabase.from("lead_stage_history").insert({ tenant_id: tenant.id, lead_id: leadId, from_stage_key: lead.stage_key, to_stage_key: stageKey, changed_by: user.id, note: note || null });
  await supabase.from("lead_activities").insert({ tenant_id: tenant.id, lead_id: leadId, activity_type: "stage_change", subject: `Moved to ${stageKey.replaceAll("_", " ")}`, body: note || null, actor_user_id: user.id });
  revalidatePath("/admin/leads"); revalidatePath("/admin/pipeline"); revalidatePath(`/admin/leads/${leadId}`);
  redirect(`/admin/leads/${leadId}?stage=updated`);
}

export async function addLeadActivity(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin();
  const leadId = String(formData.get("lead_id") || "");
  const parsed = activitySchema.safeParse(formObject(formData));
  if (!parsed.success) redirect(`/admin/leads/${leadId}?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid activity")}`);
  const { error } = await supabase.from("lead_activities").insert({
    tenant_id: tenant.id, lead_id: leadId, activity_type: parsed.data.activity_type,
    subject: parsed.data.subject, body: parsed.data.body || null, actor_user_id: user.id,
  });
  if (error) redirect(`/admin/leads/${leadId}?error=${encodeURIComponent(error.message)}`);
  const contactAt = ["call", "email", "whatsapp"].includes(parsed.data.activity_type) ? new Date().toISOString() : undefined;
  if (contactAt) await supabase.from("leads").update({ last_contacted_at: contactAt }).eq("tenant_id", tenant.id).eq("id", leadId);
  revalidatePath(`/admin/leads/${leadId}`); revalidatePath("/admin/leads");
  redirect(`/admin/leads/${leadId}?activity=added`);
}

export async function assignLead(formData: FormData) {
  const { supabase, tenant, user } = await requireManager();
  const leadId = String(formData.get("lead_id") || "");
  const assigneeId = String(formData.get("assigned_to") || "");
  const { data: previous, error: readError } = await supabase.from("leads").select("assigned_to").eq("tenant_id", tenant.id).eq("id", leadId).single();
  if (readError || !previous) redirect(`/admin/leads/${leadId}?error=${encodeURIComponent("Lead not found")}`);
  if (assigneeId) {
    const { data: activeMember } = await supabase.from("tenant_memberships").select("user_id").eq("tenant_id", tenant.id).eq("user_id", assigneeId).eq("is_active", true).maybeSingle();
    if (!activeMember) redirect(`/admin/leads/${leadId}?error=${encodeURIComponent("Choose an active member of this workspace")}`);
  }
  const { error } = await supabase.from("leads").update({ assigned_to: assigneeId || null }).eq("tenant_id", tenant.id).eq("id", leadId);
  if (error) redirect(`/admin/leads/${leadId}?error=${encodeURIComponent(error.message)}`);
  await supabase.from("lead_activities").insert({
    tenant_id: tenant.id, lead_id: leadId, activity_type: "assignment", subject: assigneeId ? "Lead assigned" : "Lead unassigned",
    metadata: { previous_assignee: previous.assigned_to, new_assignee: assigneeId || null }, actor_user_id: user.id,
  });
  revalidatePath("/admin/leads"); revalidatePath("/admin/pipeline"); revalidatePath(`/admin/leads/${leadId}`);
  redirect(`/admin/leads/${leadId}?assigned=1`);
}

export async function markLeadDuplicateReviewed(formData: FormData) {
  const { supabase, tenant, user } = await requireManager();
  const leadId = String(formData.get("lead_id") || "");
  const { error } = await supabase.from("leads").update({ duplicate_review_required: false, duplicate_reviewed_at: new Date().toISOString(), duplicate_reviewed_by: user.id }).eq("tenant_id", tenant.id).eq("id", leadId);
  if (error) redirect(`/admin/leads/${leadId}?error=${encodeURIComponent(error.message)}`);
  revalidatePath(`/admin/leads/${leadId}`); revalidatePath("/admin/leads");
  redirect(`/admin/leads/${leadId}?duplicate=reviewed`);
}

export async function addLeadPropertyInterest(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin();
  const leadId = String(formData.get("lead_id") || "");
  const propertyId = String(formData.get("property_id") || "");
  if (!propertyId) redirect(`/admin/leads/${leadId}?error=Select+a+property`);
  const { error } = await supabase.from("lead_property_interest").upsert({
    tenant_id: tenant.id, lead_id: leadId, property_id: propertyId, interest_status: "shared", added_by: user.id,
  }, { onConflict: "tenant_id,lead_id,property_id" });
  if (error) redirect(`/admin/leads/${leadId}?error=${encodeURIComponent(error.message)}`);
  await supabase.from("lead_activities").insert({ tenant_id: tenant.id, lead_id: leadId, activity_type: "property_shared", subject: "Property shared with lead", metadata: { property_id: propertyId }, actor_user_id: user.id });
  revalidatePath(`/admin/leads/${leadId}`);
  redirect(`/admin/leads/${leadId}?property=added`);
}


export async function updateLeadCommunicationPreference(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin();
  const leadId = String(formData.get("lead_id") || "");
  const optedOut = formData.get("opted_out") === "true";
  if (!leadId) redirect("/admin/leads?error=Missing+lead");
  if (!optedOut && formData.get("renewed_consent") !== "on") {
    redirect(`/admin/leads/${leadId}?error=${encodeURIComponent("Confirm renewed customer consent before re-enabling messages")}`);
  }
  const update = optedOut
    ? { communication_opted_out_at: new Date().toISOString(), communication_opt_out_source: "manual" }
    : { communication_opted_out_at: null, communication_opt_out_source: null, consent_at: new Date().toISOString() };
  const { error } = await supabase.from("leads").update(update).eq("tenant_id", tenant.id).eq("id", leadId);
  if (error) redirect(`/admin/leads/${leadId}?error=${encodeURIComponent(error.message)}`);
  await supabase.from("lead_activities").insert({
    tenant_id: tenant.id, lead_id: leadId, activity_type: "system",
    subject: optedOut ? "Customer opted out of automated communications" : "Customer renewed consent for communications",
    body: optedOut ? "Manual opt-out recorded by workspace user." : "Renewed consent confirmed by workspace user.",
    metadata: { preference: optedOut ? "opted_out" : "consented" }, actor_user_id: user.id,
  });
  revalidatePath(`/admin/leads/${leadId}`);
  revalidatePath("/admin/leads");
  redirect(`/admin/leads/${leadId}?consent=updated`);
}
