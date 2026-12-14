import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { processAutomationEvent } from "@/lib/automation/processor";
import { createInAppNotification } from "@/lib/automation/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type QueueEvent = {
  id: string;
  tenant_id: string;
  event_key: string;
  idempotency_key: string;
  payload: Record<string, unknown>;
  attempts: number;
};

function authorized(request: Request) {
  const expected = process.env.CRON_SECRET || "";
  const provided = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || request.headers.get("x-cron-secret") || "";
  if (!expected || !provided) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function issueDueReminders(admin: ReturnType<typeof createAdminClient>) {
  const now = new Date();
  const soon = new Date(now.getTime() + 60 * 60 * 1000);
  const [dueTaskResult, overdueTaskResult, visitResult] = await Promise.all([
    admin.from("tasks").select("id,tenant_id,lead_id,title,task_type,due_at,assigned_to,created_by,status")
      .in("status", ["pending", "in_progress"]).gte("due_at", now.toISOString()).lte("due_at", soon.toISOString())
      .is("due_reminder_sent_at", null).order("due_at", { ascending: true }).limit(250),
    admin.from("tasks").select("id,tenant_id,lead_id,title,task_type,due_at,assigned_to,created_by,status")
      .in("status", ["pending", "in_progress"]).lt("due_at", now.toISOString())
      .is("overdue_reminder_sent_at", null).order("due_at", { ascending: true }).limit(250),
    admin.from("site_visits").select("id,tenant_id,lead_id,scheduled_at,assigned_to,created_by,status")
      .in("status", ["requested", "scheduled", "confirmed", "rescheduled"]).gte("scheduled_at", now.toISOString())
      .lte("scheduled_at", soon.toISOString()).is("approaching_reminder_sent_at", null)
      .order("scheduled_at", { ascending: true }).limit(250),
  ]);
  if (dueTaskResult.error) throw new Error(`Could not query due tasks: ${dueTaskResult.error.message}`);
  if (overdueTaskResult.error) throw new Error(`Could not query overdue tasks: ${overdueTaskResult.error.message}`);
  if (visitResult.error) throw new Error(`Could not query upcoming visits: ${visitResult.error.message}`);
  let created = 0;
  let considered = 0;

  for (const task of dueTaskResult.data || []) {
    const userId = task.assigned_to || task.created_by;
    if (userId) {
      const result = await createInAppNotification(admin, {
        tenantId: task.tenant_id,
        userId,
        type: task.task_type === "follow_up" ? "follow_up_due" : "task_due",
        title: task.task_type === "follow_up" ? "Follow-up approaching" : "Task due soon",
        body: `${task.title} · Due within the next hour`,
        actionUrl: "/admin/tasks?view=upcoming",
        entityType: "task",
        entityId: task.id,
        dedupeKey: `scheduled:due:${task.id}:${task.due_at}`,
        metadata: { task_id: task.id, due_at: task.due_at },
      });
      if (result.created) created++;
    }
    const { error } = await admin.from("tasks").update({ due_reminder_sent_at: now.toISOString() })
      .eq("tenant_id", task.tenant_id).eq("id", task.id).is("due_reminder_sent_at", null);
    if (error) throw new Error(`Could not mark task reminder: ${error.message}`);
    considered++;
  }

  for (const task of overdueTaskResult.data || []) {
    const userId = task.assigned_to || task.created_by;
    if (userId) {
      const result = await createInAppNotification(admin, {
        tenantId: task.tenant_id,
        userId,
        type: task.task_type === "follow_up" ? "follow_up_overdue" : "task_overdue",
        title: task.task_type === "follow_up" ? "Follow-up is overdue" : "Task is overdue",
        body: `${task.title} · Past its due time`,
        actionUrl: "/admin/tasks?view=overdue",
        entityType: "task",
        entityId: task.id,
        dedupeKey: `scheduled:overdue:${task.id}:${task.due_at}`,
        metadata: { task_id: task.id, due_at: task.due_at },
      });
      if (result.created) created++;
    }
    const { error } = await admin.from("tasks").update({ overdue_reminder_sent_at: now.toISOString() })
      .eq("tenant_id", task.tenant_id).eq("id", task.id).is("overdue_reminder_sent_at", null);
    if (error) throw new Error(`Could not mark overdue reminder: ${error.message}`);
    considered++;
  }

  for (const visit of visitResult.data || []) {
    const userId = visit.assigned_to || visit.created_by;
    if (userId) {
      const result = await createInAppNotification(admin, {
        tenantId: visit.tenant_id,
        userId,
        type: "site_visit_approaching",
        title: "Site visit approaching",
        body: "A site visit is scheduled within the next hour. Review the appointment details.",
        actionUrl: "/admin/site-visits",
        entityType: "site_visit",
        entityId: visit.id,
        dedupeKey: `scheduled:site-visit-approaching:${visit.id}:${visit.scheduled_at}`,
        metadata: { site_visit_id: visit.id, scheduled_at: visit.scheduled_at },
      });
      if (result.created) created++;
    }
    const { error } = await admin.from("site_visits").update({ approaching_reminder_sent_at: now.toISOString() })
      .eq("tenant_id", visit.tenant_id).eq("id", visit.id).is("approaching_reminder_sent_at", null);
    if (error) throw new Error(`Could not mark site visit reminder: ${error.message}`);
    considered++;
  }

  return {
    dueTaskCandidates: dueTaskResult.data?.length || 0,
    overdueTaskCandidates: overdueTaskResult.data?.length || 0,
    visitCandidates: visitResult.data?.length || 0,
    recordsConsidered: considered,
    notificationsCreated: created,
  };
}

async function handler(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("claim_automation_events", { p_limit: 50, p_worker: "phase3-cron" });
    if (error) throw new Error(`Could not claim automation events: ${error.message}`);
    const events = (data || []) as QueueEvent[];
    let processed = 0;
    let retried = 0;
    for (const event of events) {
      try {
        const result = await processAutomationEvent(admin, event);
        if (result.failed) {
          const exhausted = event.attempts >= 5;
          await admin.from("automation_events").update({
            status: exhausted ? "failed" : "pending",
            available_at: new Date(Date.now() + Math.min(60, event.attempts * 5) * 60 * 1000).toISOString(),
            locked_at: null,
            locked_by: null,
            last_error: exhausted ? "One or more automation actions failed after five attempts." : "One or more automation actions failed; retry scheduled.",
          }).eq("id", event.id);
          if (exhausted) retried++;
          else retried++;
        } else {
          await admin.from("automation_events").update({ status: "processed", processed_at: new Date().toISOString(), locked_at: null, locked_by: null, last_error: null }).eq("id", event.id);
          processed++;
        }
      } catch (error) {
        const exhausted = event.attempts >= 5;
        const message = error instanceof Error ? error.message.slice(0, 1000) : "Automation event failed";
        await admin.from("automation_events").update({
          status: exhausted ? "failed" : "pending",
          available_at: new Date(Date.now() + Math.min(60, event.attempts * 5) * 60 * 1000).toISOString(),
          locked_at: null,
          locked_by: null,
          last_error: message,
        }).eq("id", event.id);
        retried++;
      }
    }
    const reminders = await issueDueReminders(admin);
    const { data: purgedAiConversations, error: aiPurgeError } = await admin.rpc("purge_expired_ai_conversations", { p_limit: 500 });
    if (aiPurgeError) throw new Error(`Could not apply AI conversation retention: ${aiPurgeError.message}`);
    const { data: purgedRateLimitBuckets, error: rateLimitPurgeError } = await admin.rpc("purge_expired_public_rate_limits", { p_limit: 1000 });
    if (rateLimitPurgeError) throw new Error(`Could not purge expired public rate-limit records: ${rateLimitPurgeError.message}`);
    return NextResponse.json({ success: true, claimed: events.length, processed, retried, reminders, purgedAiConversations: purgedAiConversations || 0, purgedRateLimitBuckets: purgedRateLimitBuckets || 0 });
  } catch (error) {
    console.error("Automation cron failed", error);
    return NextResponse.json({ error: "Automation processing failed. Check server logs for the event details." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

export const GET = handler;
export const POST = handler;
