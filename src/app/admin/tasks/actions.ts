"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireManager } from "@/lib/auth";
import { taskSchema } from "@/lib/validation/crm";
import { localDateTimeToIso } from "@/lib/date-time";

export async function createTask(formData: FormData) {
  const { supabase, tenant, user, membership } = await requireAdmin();
  const parsed = taskSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect(`/admin/tasks?error=${encodeURIComponent(parsed.error.issues[0]?.message || "Invalid task")}`);
  const v = parsed.data;
  let dueAt = "";
  try { dueAt = localDateTimeToIso(v.due_at, tenant.timezone || "Asia/Kolkata"); }
  catch { redirect("/admin/tasks?error=Enter+a+valid+due+date+and+time"); }
  const canAssignOthers = ["business_owner", "business_admin", "manager"].includes(membership.role);
  const assignedTo = canAssignOthers ? (v.assigned_to || null) : user.id;
  if (assignedTo) {
    const { data: activeMember } = await supabase.from("tenant_memberships").select("user_id").eq("tenant_id", tenant.id).eq("user_id", assignedTo).eq("is_active", true).maybeSingle();
    if (!activeMember) redirect("/admin/tasks?error=Choose+an+active+workspace+member");
  }
  if (v.lead_id && assignedTo && assignedTo !== user.id) {
    const { data: linkedLead } = await supabase.from("leads").select("assigned_to").eq("tenant_id", tenant.id).eq("id", v.lead_id).maybeSingle();
    if (linkedLead?.assigned_to !== assignedTo) redirect("/admin/tasks?error=Assign+the+lead+to+the+same+agent+before+assigning+its+task");
  }
  const { data: task, error } = await supabase.from("tasks").insert({
    tenant_id: tenant.id,
    title: v.title,
    description: v.description || null,
    task_type: v.task_type,
    priority: v.priority,
    due_at: dueAt,
    lead_id: v.lead_id || null,
    assigned_to: assignedTo,
    created_by: user.id,
  }).select("id").single();
  if (error || !task) redirect(`/admin/tasks?error=${encodeURIComponent(error?.message || "Unable to create task")}`);
  if (v.lead_id) {
    await supabase.from("lead_activities").insert({ tenant_id: tenant.id, lead_id: v.lead_id, activity_type: "system", subject: "Follow-up task created", metadata: { task_id: task.id, title: v.title, due_at: dueAt }, actor_user_id: user.id });
    revalidatePath(`/admin/leads/${v.lead_id}`);
  }
  revalidatePath("/admin/tasks");
  redirect("/admin/tasks?created=1");
}

export async function updateTaskStatus(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin();
  const taskId = String(formData.get("task_id") || "");
  const status = String(formData.get("status") || "");
  if (!["pending", "in_progress", "completed", "cancelled"].includes(status)) redirect("/admin/tasks?error=Invalid+task+status");
  const { data: task, error } = await supabase.from("tasks").update({
    status,
    completed_at: status === "completed" ? new Date().toISOString() : null,
  }).eq("tenant_id", tenant.id).eq("id", taskId).select("lead_id,title").maybeSingle();
  if (error || !task) redirect(`/admin/tasks?error=${encodeURIComponent(error?.message || "Task not found or access denied")}`);
  if (task.lead_id) {
    await supabase.from("lead_activities").insert({ tenant_id: tenant.id, lead_id: task.lead_id, activity_type: "system", subject: `Task ${status.replaceAll("_", " ")}`, body: task.title, actor_user_id: user.id });
    revalidatePath(`/admin/leads/${task.lead_id}`);
  }
  revalidatePath("/admin/tasks"); revalidatePath("/admin");
  redirect("/admin/tasks?updated=1");
}

export async function updateTask(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin();
  const taskId = String(formData.get("task_id") || "");
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim().slice(0, 2000);
  const priority = String(formData.get("priority") || "normal");
  const dueAtValue = String(formData.get("due_at") || "");
  if (title.length < 2 || title.length > 160 || !["low", "normal", "high", "urgent"].includes(priority)) redirect("/admin/tasks?error=Invalid+task+details");
  let dueAt = "";
  try { dueAt = localDateTimeToIso(dueAtValue, tenant.timezone || "Asia/Kolkata"); }
  catch { redirect("/admin/tasks?error=Enter+a+valid+due+date+and+time"); }
  const { data: task, error } = await supabase.from("tasks").update({ title, description: description || null, priority, due_at: dueAt }).eq("tenant_id", tenant.id).eq("id", taskId).select("lead_id").maybeSingle();
  if (error || !task) redirect(`/admin/tasks?error=${encodeURIComponent(error?.message || "Task not found or access denied")}`);
  if (task.lead_id) {
    await supabase.from("lead_activities").insert({ tenant_id: tenant.id, lead_id: task.lead_id, activity_type: "system", subject: "Follow-up task updated", body: title, actor_user_id: user.id });
    revalidatePath(`/admin/leads/${task.lead_id}`);
  }
  revalidatePath("/admin/tasks");
  redirect("/admin/tasks?updated=1");
}

export async function deleteTask(formData: FormData) {
  const { supabase, tenant, user } = await requireManager();
  const taskId = String(formData.get("task_id") || "");
  const { data: task } = await supabase.from("tasks").select("lead_id,title").eq("tenant_id", tenant.id).eq("id", taskId).maybeSingle();
  const { error } = await supabase.from("tasks").delete().eq("tenant_id", tenant.id).eq("id", taskId);
  if (error) redirect(`/admin/tasks?error=${encodeURIComponent(error.message)}`);
  if (task?.lead_id) {
    await supabase.from("lead_activities").insert({ tenant_id: tenant.id, lead_id: task.lead_id, activity_type: "system", subject: "Follow-up task deleted", body: task.title, actor_user_id: user.id });
    revalidatePath(`/admin/leads/${task.lead_id}`);
  }
  revalidatePath("/admin/tasks");
  redirect("/admin/tasks?deleted=1");
}
