import "server-only";
import { createInAppNotification } from "@/lib/automation/notifications";
import { sendTransactionalEmail } from "@/lib/integrations/email";
import { sendWhatsAppTemplate } from "@/lib/integrations/whatsapp";
import { resolveWhatsAppBodyParameters } from "@/lib/automation/template-values";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;
type AutomationEvent = {
  id: string;
  tenant_id: string;
  event_key: string;
  payload: Record<string, unknown>;
  attempts: number;
};
type AutomationRule = {
  id: string;
  tenant_id: string;
  rule_key: string;
  name: string;
  actions: Array<Record<string, unknown>>;
  conditions: Record<string, unknown>;
};
type LeadRecord = {
  id: string;
  tenant_id: string;
  name: string;
  phone: string;
  email: string | null;
  source: string;
  assigned_to: string | null;
  consent_at: string | null;
  communication_opted_out_at: string | null;
};

function htmlEscape(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
}

async function resolveLead(admin: AdminClient, tenantId: string, payload: Record<string, unknown>) {
  const leadId = String(payload.lead_id || "");
  if (!leadId) return null;
  const { data } = await admin.from("leads").select("id,tenant_id,name,phone,email,source,assigned_to,consent_at,communication_opted_out_at")
    .eq("tenant_id", tenantId).eq("id", leadId).maybeSingle();
  return (data || null) as LeadRecord | null;
}

async function notifyMembers(
  admin: AdminClient,
  event: AutomationEvent,
  userIds: string[],
  type: string,
  title: string,
  body: string,
  actionUrl: string,
  entityType: string,
  entityId: string | null,
) {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  for (const userId of uniqueIds) {
    await createInAppNotification(admin, {
      tenantId: event.tenant_id,
      userId,
      type,
      title,
      body,
      actionUrl,
      entityType,
      entityId,
      dedupeKey: `event:${event.id}:${type}:${userId}`,
      metadata: { event_id: event.id, event_key: event.event_key },
    });
  }
}

async function runAction(admin: AdminClient, event: AutomationEvent, action: Record<string, unknown>) {
  const payload = event.payload || {};
  const lead = await resolveLead(admin, event.tenant_id, payload);
  const leadId = lead?.id || (typeof payload.lead_id === "string" ? payload.lead_id : null);
  const payloadAssignee = typeof payload.assigned_to === "string" ? payload.assigned_to : null;
  // A task or visit can have a different assignee than its linked lead. Prefer
  // the record's own assignment for those event types.
  const isTaskEvent = event.event_key.startsWith("task.");
  const isVisitEvent = event.event_key.startsWith("site_visit.");
  const assignedTo = isTaskEvent || isVisitEvent ? payloadAssignee : (lead?.assigned_to || payloadAssignee);
  const actionType = String(action.type || "");

  if (actionType === "notify_task_assignee") {
    if (!assignedTo) return { status: "skipped", reason: "Task has no assigned user." };
    const taskId = typeof payload.task_id === "string" ? payload.task_id : null;
    await notifyMembers(admin, event, [assignedTo], "task_assigned", "A task was assigned to you", String(payload.title || "Review your new task"), "/admin/tasks", "task", taskId);
    return { status: "succeeded", recipients: 1 };
  }

  if (actionType === "notify_assignee_or_managers" || actionType === "notify_assignee") {
    let recipients: string[] = assignedTo ? [assignedTo] : [];
    const isConverted = event.event_key === "lead.stage_changed" && payload.stage_key === "converted";
    const shouldNotifyManagers = actionType === "notify_assignee_or_managers" && (!assignedTo || isConverted);
    if (shouldNotifyManagers) {
      const { data: managers } = await admin.from("tenant_memberships").select("user_id")
        .eq("tenant_id", event.tenant_id).eq("is_active", true).in("role", ["business_owner", "business_admin", "manager"]);
      recipients = [...recipients, ...(managers || []).map((member: { user_id: string }) => member.user_id)];
    }
    if (!recipients.length) return { status: "skipped", reason: "No eligible assignee or manager was found." };
    const isVisit = event.event_key.startsWith("site_visit.");
    const title = isConverted ? "Lead converted" : event.event_key === "lead.assigned" ? "A lead was assigned to you" : event.event_key === "site_visit.changed" ? "Site visit updated" : isVisit ? "Site visit scheduled" : "New lead received";
    const body = isVisit
      ? `${lead?.name || "A customer"} has a site visit update. Review the appointment details.`
      : isConverted ? `${lead?.name || "A lead"} has reached the Converted stage.`
      : `${lead?.name || String(payload.name || "A new customer")} · ${lead?.phone || String(payload.phone || "Contact details available in CRM")}`;
    const entityId = isVisit && typeof payload.site_visit_id === "string" ? payload.site_visit_id : leadId;
    const route = isVisit && entityId ? "/admin/site-visits" : leadId ? `/admin/leads/${leadId}` : "/admin/leads";
    const notificationType = isConverted ? "lead_converted" : event.event_key === "lead.assigned" ? "lead_assigned" : event.event_key === "site_visit.changed" ? "site_visit_changed" : isVisit ? "site_visit_scheduled" : "new_lead";
    await notifyMembers(admin, event, recipients, notificationType, title, body, route, isVisit ? "site_visit" : "lead", entityId);
    return { status: "succeeded", recipients: recipients.length };
  }

  if (actionType === "create_task") {
    if (!leadId) return { status: "skipped", reason: "A lead-linked task requires a lead." };
    const dueMinutes = Math.max(5, Math.min(10080, Number(action.due_in_minutes || 30)));
    const { data: existing } = await admin.from("tasks").select("id").eq("tenant_id", event.tenant_id)
      .eq("lead_id", leadId).eq("title", String(action.title || "Initial contact"))
      .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()).limit(1);
    if (existing?.length) return { status: "skipped", reason: "Equivalent initial task already exists.", task_id: existing[0].id };
    const { data: task, error } = await admin.from("tasks").insert({
      tenant_id: event.tenant_id,
      lead_id: leadId,
      title: String(action.title || "Contact new lead").slice(0, 160),
      description: "Automatically created by a workspace automation rule.",
      task_type: ["follow_up", "call", "email", "document", "meeting", "other"].includes(String(action.task_type)) ? action.task_type : "call",
      priority: ["low", "normal", "high", "urgent"].includes(String(action.priority)) ? action.priority : "high",
      due_at: new Date(Date.now() + dueMinutes * 60 * 1000).toISOString(),
      assigned_to: assignedTo,
      created_by: null,
    }).select("id").single();
    if (error || !task) throw new Error(`Could not create initial contact task: ${error?.message || "Unknown database error"}`);
    return { status: "succeeded", task_id: task.id };
  }

  if (actionType === "send_email_template" || actionType === "send_whatsapp_template") {
    if (!lead) return { status: "skipped", reason: "Lead record was not found." };
    if (!lead.consent_at) return { status: "skipped", reason: "Customer communication consent is not recorded." };
    if (lead.communication_opted_out_at) return { status: "skipped", reason: "Customer has opted out of communications." };
    const channel = actionType === "send_email_template" ? "email" : "whatsapp";
    const provider = channel === "email" ? "resend" : "whatsapp_cloud";
    const [{ data: integration }, { data: template }, { data: tenant }] = await Promise.all([
      admin.from("integration_settings").select("is_enabled,public_config,secret_reference").eq("tenant_id", event.tenant_id).eq("provider", provider).maybeSingle(),
      admin.from("message_templates").select("template_key,channel,category,subject,body,provider_template_name,language_code,whatsapp_body_parameters,is_active").eq("tenant_id", event.tenant_id).eq("template_key", String(action.template_key || "")).eq("channel", channel).maybeSingle(),
      admin.from("tenants").select("name,email,timezone").eq("id", event.tenant_id).maybeSingle(),
    ]);
    if (!integration?.is_enabled || !template?.is_active) return { status: "skipped", reason: "Integration or message template is disabled." };
    if (template.category !== "utility") return { status: "skipped", reason: "Automated sends are limited to utility templates until channel-specific marketing consent and opt-out handling are implemented." };
    let propertyTitle = "";
    let propertyId = typeof payload.property_id === "string" ? payload.property_id : null;
    if (!propertyId && leadId) {
      const { data: interest } = await admin.from("lead_property_interest").select("property_id")
        .eq("tenant_id", event.tenant_id).eq("lead_id", leadId).order("created_at", { ascending: true }).limit(1).maybeSingle();
      propertyId = interest?.property_id || null;
    }
    if (propertyId) {
      const { data: property } = await admin.from("properties").select("title").eq("tenant_id", event.tenant_id).eq("id", propertyId).maybeSingle();
      propertyTitle = property?.title || "";
    }
    const scheduledAt = typeof payload.scheduled_at === "string"
      ? new Date(payload.scheduled_at).toLocaleString("en-IN", { timeZone: tenant?.timezone || "Asia/Kolkata" })
      : "";
    const templateVariables: Record<string, string> = {
      name: lead.name,
      business_name: String(tenant?.name || "Our team"),
      property_title: propertyTitle,
      scheduled_at: scheduledAt,
    };

    if (channel === "email") {
      if (!lead.email) return { status: "skipped", reason: "The lead has no email address." };
      const config = (integration.public_config || {}) as Record<string, unknown>;
      const fromEmail = String(config.from_email || process.env.RESEND_FROM_EMAIL || "");
      const fromName = String(config.from_name || tenant?.name || "");
      if (!fromEmail) throw new Error("Configure the verified sender email in Communication Integrations.");
      const vars = templateVariables;
      const subject = String(template.subject || "A message from our team").replace(/\{\{([a-z_]+)\}\}/g, (_, key: string) => vars[key] || "");
      const textBody = String(template.body).replace(/\{\{([a-z_]+)\}\}/g, (_, key: string) => vars[key] || "");
      const emailSecretRef = `TENANT_${event.tenant_id.replaceAll("-", "").toUpperCase()}_RESEND_API_KEY`;
      const apiKey = process.env[emailSecretRef] || process.env.RESEND_API_KEY || "";
      let providerResult: { provider: string; messageId: string };
      try {
        providerResult = await sendTransactionalEmail({ apiKey, from: `${fromName} <${fromEmail}>`, to: lead.email, subject, html: `<div>${textBody.split("\n").map((line) => `<p>${htmlEscape(line)}</p>`).join("")}</div>`, text: textBody });
        await admin.from("communication_logs").insert({ tenant_id: event.tenant_id, lead_id: lead.id, channel, direction: "outbound", status: "sent", recipient: lead.email, subject, message_body: textBody, provider: providerResult.provider, provider_message_id: providerResult.messageId, metadata: { automation_event_id: event.id, template_key: template.template_key }, sent_at: new Date().toISOString() });
        return { status: "succeeded", provider_message_id: providerResult.messageId };
      } catch (error) {
        await admin.from("communication_logs").insert({ tenant_id: event.tenant_id, lead_id: lead.id, channel, direction: "outbound", status: "failed", recipient: lead.email, subject, error_message: error instanceof Error ? error.message.slice(0, 500) : "Email send failed", provider: "resend", metadata: { automation_event_id: event.id, template_key: template.template_key } });
        throw error;
      }
    }
    if (!lead.phone || !template.provider_template_name) return { status: "skipped", reason: "Phone number or approved WhatsApp template name is missing." };
    const config = (integration.public_config || {}) as Record<string, unknown>;
    try {
      const whatsappSecretRef = `TENANT_${event.tenant_id.replaceAll("-", "").toUpperCase()}_WHATSAPP_ACCESS_TOKEN`;
      const accessToken = process.env[whatsappSecretRef] || process.env.WHATSAPP_ACCESS_TOKEN || "";
      const providerResult = await sendWhatsAppTemplate({
        accessToken,
        phoneNumberId: String(config.phone_number_id || ""),
        apiVersion: String(config.api_version || "v26.0"),
        to: lead.phone,
        templateName: template.provider_template_name,
        languageCode: template.language_code || "en",
        bodyParameters: resolveWhatsAppBodyParameters(template.whatsapp_body_parameters, templateVariables),
      });
      await admin.from("communication_logs").insert({ tenant_id: event.tenant_id, lead_id: lead.id, channel, direction: "outbound", status: "sent", recipient: lead.phone, message_body: `[WhatsApp template: ${template.provider_template_name}]`, provider: providerResult.provider, provider_message_id: providerResult.messageId, metadata: { automation_event_id: event.id, template_key: template.template_key }, sent_at: new Date().toISOString() });
      return { status: "succeeded", provider_message_id: providerResult.messageId };
    } catch (error) {
      await admin.from("communication_logs").insert({ tenant_id: event.tenant_id, lead_id: lead.id, channel, direction: "outbound", status: "failed", recipient: lead.phone, error_message: error instanceof Error ? error.message.slice(0, 500) : "WhatsApp send failed", provider: "whatsapp_cloud", metadata: { automation_event_id: event.id, template_key: template.template_key } });
      throw error;
    }
  }

  return { status: "skipped", reason: `Unsupported automation action: ${actionType || "(empty)"}` };
}

export async function processAutomationEvent(admin: AdminClient, event: AutomationEvent) {
  const { data: rules, error: ruleError } = await admin.from("automation_rules").select("id,tenant_id,rule_key,name,actions,conditions")
    .eq("tenant_id", event.tenant_id).eq("trigger_event", event.event_key).eq("is_enabled", true);
  if (ruleError) throw new Error(`Could not load automation rules: ${ruleError.message}`);
  let failed = false;
  for (const rule of (rules || []) as AutomationRule[]) {
    const conditions = rule.conditions || {};
    if (typeof conditions.stage_key === "string" && event.payload?.stage_key !== conditions.stage_key) continue;
    if (typeof conditions.status === "string" && event.payload?.status !== conditions.status) continue;
    const { data: prior } = await admin.from("automation_executions").select("id,status").eq("tenant_id", event.tenant_id).eq("rule_id", rule.id).eq("event_id", event.id).maybeSingle();
    if (prior?.status === "succeeded" || prior?.status === "partial" || prior?.status === "skipped") continue;
    let executionId = prior?.id as string | undefined;
    if (!executionId) {
      const { data: inserted, error: insertError } = await admin.from("automation_executions").insert({ tenant_id: event.tenant_id, rule_id: rule.id, event_id: event.id, status: "running" }).select("id").single();
      if (insertError || !inserted) {
        if (insertError?.code === "23505") continue;
        throw new Error(`Could not create automation execution: ${insertError?.message || "Unknown error"}`);
      }
      executionId = inserted.id;
    } else {
      await admin.from("automation_executions").update({ status: "running", error_message: null, completed_at: null, started_at: new Date().toISOString() }).eq("id", executionId);
    }

    const results: Array<Record<string, unknown>> = [];
    let actionFailed = false;
    for (const action of rule.actions || []) {
      try { results.push(await runAction(admin, event, action)); }
      catch (error) { actionFailed = true; failed = true; results.push({ status: "failed", error: error instanceof Error ? error.message : "Action failed" }); }
    }
    await admin.from("automation_executions").update({
      status: actionFailed ? "failed" : results.every((result) => result.status === "skipped") ? "skipped" : "succeeded",
      result: { actions: results },
      error_message: actionFailed ? results.filter((result) => result.status === "failed").map((result) => result.error).join("; ").slice(0, 1000) : null,
      completed_at: new Date().toISOString(),
    }).eq("id", executionId);
  }
  return { ruleCount: (rules || []).length, failed };
}
