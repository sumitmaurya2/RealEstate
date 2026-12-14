import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendTransactionalEmail } from "@/lib/integrations/email";

export type NotificationInput = {
  tenantId: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  actionUrl?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  dedupeKey: string;
  metadata?: Record<string, unknown>;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
}

async function sendTeamEmailNotification(admin: SupabaseClient, input: NotificationInput) {
  const [{ data: userResult }, { data: integration }, { data: tenant }] = await Promise.all([
    admin.auth.admin.getUserById(input.userId),
    admin.from("integration_settings").select("is_enabled,public_config,secret_reference").eq("tenant_id", input.tenantId).eq("provider", "resend").maybeSingle(),
    admin.from("tenants").select("name").eq("id", input.tenantId).maybeSingle(),
  ]);
  const email = userResult?.user?.email;
  if (!email || !integration?.is_enabled) return;
  const config = (integration.public_config || {}) as Record<string, unknown>;
  const fromEmail = String(config.from_email || process.env.RESEND_FROM_EMAIL || "");
  const fromName = String(config.from_name || tenant?.name || "ElvoraGo");
  const secretReference = `TENANT_${input.tenantId.replaceAll("-", "").toUpperCase()}_RESEND_API_KEY`;
  const apiKey = process.env[secretReference] || process.env.RESEND_API_KEY || "";
  if (!fromEmail || !apiKey) return;

  const { data: priorLog } = await admin.from("communication_logs").select("id").eq("tenant_id", input.tenantId)
    .eq("channel", "email").contains("metadata", { notification_dedupe_key: input.dedupeKey }).limit(1).maybeSingle();
  if (priorLog) return;

  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  const actionLink = input.actionUrl ? `${baseUrl}${input.actionUrl}` : "";
  const text = `${input.title}\n\n${input.body}${actionLink ? `\n\nOpen: ${actionLink}` : ""}`;
  try {
    const sent = await sendTransactionalEmail({
      apiKey,
      from: `${fromName} <${fromEmail}>`,
      to: email,
      subject: input.title,
      text,
      html: `<div><h2>${escapeHtml(input.title)}</h2><p>${escapeHtml(input.body)}</p>${actionLink ? `<p><a href="${escapeHtml(actionLink)}">Open in workspace</a></p>` : ""}</div>`,
    });
    await admin.from("communication_logs").insert({ tenant_id: input.tenantId, channel: "email", direction: "outbound", status: "sent", recipient: email, subject: input.title, message_body: input.body, provider: sent.provider, provider_message_id: sent.messageId, metadata: { notification_dedupe_key: input.dedupeKey, notification_type: input.type }, sent_at: new Date().toISOString() });
  } catch (error) {
    await admin.from("communication_logs").insert({ tenant_id: input.tenantId, channel: "email", direction: "outbound", status: "failed", recipient: email, subject: input.title, provider: "resend", error_message: error instanceof Error ? error.message.slice(0, 500) : "Team notification email failed", metadata: { notification_dedupe_key: input.dedupeKey, notification_type: input.type } });
  }
}

export async function createInAppNotification(admin: SupabaseClient, input: NotificationInput) {
  const { data: preference } = await admin.from("notification_preferences")
    .select("in_app_enabled,email_enabled,event_preferences")
    .eq("tenant_id", input.tenantId).eq("user_id", input.userId).maybeSingle();
  const preferences = preference?.event_preferences && typeof preference.event_preferences === "object"
    ? preference.event_preferences as Record<string, unknown> : {};
  if (preferences[input.type] === false) return { created: false, reason: "event_disabled" as const };

  let created = false;
  if (preference?.in_app_enabled !== false) {
    const { data, error } = await admin.from("notifications").upsert({
      tenant_id: input.tenantId,
      recipient_user_id: input.userId,
      notification_type: input.type,
      title: input.title,
      body: input.body,
      action_url: input.actionUrl || null,
      entity_type: input.entityType || null,
      entity_id: input.entityId || null,
      dedupe_key: input.dedupeKey,
      metadata: input.metadata || {},
    }, { onConflict: "tenant_id,recipient_user_id,dedupe_key", ignoreDuplicates: true }).select("id").maybeSingle();
    if (error) throw new Error(`Could not save notification: ${error.message}`);
    created = Boolean(data?.id);
  }
  if (preference?.email_enabled === true) await sendTeamEmailNotification(admin, input);
  return { created, reason: created ? undefined : "already_exists_or_in_app_disabled" as const };
}
