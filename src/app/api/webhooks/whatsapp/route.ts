import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readTextBodyLimited, RequestBodyTooLargeError } from "@/lib/security/request-body";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type WhatsAppChange = {
  value?: {
    metadata?: { phone_number_id?: string };
    contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
    messages?: Array<{ id?: string; from?: string; type?: string; text?: { body?: string }; timestamp?: string }>;
    statuses?: Array<{ id?: string; status?: string; timestamp?: string; errors?: Array<{ code?: number; title?: string; message?: string }> }>;
  };
};
type WhatsAppPayload = { entry?: Array<{ changes?: WhatsAppChange[] }> };

function signatureIsValid(rawBody: string, signature: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET || "";
  if (!secret || !signature?.startsWith("sha256=")) return false;
  const expected = Buffer.from(`sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`);
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_VERIFY_TOKEN || "";
  const tokenBytes = Buffer.from(token || "");
  const expectedBytes = Buffer.from(expected);
  const tokenMatches = Boolean(expected && tokenBytes.length === expectedBytes.length && timingSafeEqual(tokenBytes, expectedBytes));
  if (mode === "subscribe" && tokenMatches && challenge && challenge.length <= 512) {
    return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ error: "Webhook verification failed" }, { status: 403, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  let rawBody: string;
  try {
    rawBody = await readTextBodyLimited(request, 1_000_000);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) return NextResponse.json({ error: "Webhook payload too large." }, { status: 413 });
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }
  if (!signatureIsValid(rawBody, request.headers.get("x-hub-signature-256"))) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }
  let payload: WhatsAppPayload;
  try { payload = JSON.parse(rawBody) as WhatsAppPayload; }
  catch { return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 }); }
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.entry) || payload.entry.length > 100) {
    return NextResponse.json({ error: "Invalid webhook event structure." }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    let processed = 0;
    for (const entry of payload.entry || []) {
      for (const change of entry.changes || []) {
        const value = change.value;
        const phoneNumberId = value?.metadata?.phone_number_id;
        if (!phoneNumberId) continue;
        const { data: integrations } = await admin.from("integration_settings")
          .select("tenant_id,public_config").eq("provider", "whatsapp_cloud").eq("is_enabled", true);
        const integration = (integrations || []).find((item) => String((item.public_config as Record<string, unknown>)?.phone_number_id || "") === phoneNumberId);
        if (!integration) continue;
        const tenantId = integration.tenant_id;

        for (const status of value?.statuses || []) {
          if (!status.id || !status.status) continue;
          const mapped = status.status === "delivered" ? "delivered" : status.status === "read" ? "read" : status.status === "failed" ? "failed" : status.status === "sent" ? "sent" : "unknown";
          if (mapped === "unknown") continue;
          const { data: priorLog, error: priorLogError } = await admin.from("communication_logs")
            .select("id,status,metadata,delivered_at").eq("tenant_id", tenantId)
            .eq("provider", "whatsapp_cloud").eq("provider_message_id", status.id).maybeSingle();
          if (priorLogError) throw new Error(`Could not look up WhatsApp delivery status: ${priorLogError.message}`);
          const progress: Record<string, number> = { queued: 0, sent: 1, delivered: 2, failed: 3, read: 4 };
          if (priorLog && (progress[mapped] ?? 0) >= (progress[priorLog.status] ?? 0)) {
            await admin.from("communication_logs").update({
              status: mapped,
              delivered_at: ["delivered", "read"].includes(mapped) ? (priorLog.delivered_at || new Date().toISOString()) : priorLog.delivered_at,
              error_code: status.errors?.[0]?.code ? String(status.errors[0].code) : null,
              error_message: status.errors?.[0]?.message || status.errors?.[0]?.title || null,
              metadata: { ...((priorLog.metadata || {}) as Record<string, unknown>), webhook_status: status.status, webhook_timestamp: status.timestamp || null },
            }).eq("tenant_id", tenantId).eq("id", priorLog.id);
          }
          processed++;
        }

        for (const message of value?.messages || []) {
          const from = String(message.from || "").replace(/\D/g, "");
          if (!from || !message.id) continue;
          // Meta retries webhook deliveries. Skip a message already recorded so CRM
          // activity and lead updates are not repeated for the same provider message.
          const { data: priorMessage, error: priorMessageError } = await admin.from("communication_logs")
            .select("id").eq("tenant_id", tenantId).eq("provider", "whatsapp_cloud")
            .eq("provider_message_id", message.id).maybeSingle();
          if (priorMessageError) throw new Error(`Could not check WhatsApp message idempotency: ${priorMessageError.message}`);
          if (priorMessage) { processed++; continue; }
          const body = message.type === "text" ? String(message.text?.body || "").slice(0, 5000) : `[Incoming WhatsApp ${message.type || "message"}]`;
          const contact = (value?.contacts || []).find((item) => String(item.wa_id || "").replace(/\D/g, "") === from);
          const displayName = String(contact?.profile?.name || from).trim().slice(0, 120);
          const { data: createdForMessage } = await admin.from("leads").select("id,name,phone,assigned_to,consent_at,communication_opted_out_at")
            .eq("tenant_id", tenantId).eq("source_detail", `whatsapp:${message.id}`).maybeSingle();
          const { data: phoneMatch } = createdForMessage ? { data: null } : await admin.from("leads").select("id,name,phone,assigned_to,consent_at,communication_opted_out_at")
            .eq("tenant_id", tenantId).eq("phone_normalized", from).order("created_at", { ascending: true }).limit(1).maybeSingle();
          const existing = createdForMessage || phoneMatch;
          let leadId = existing?.id || null;
          const optOutCommand = /^(stop|stopall|unsubscribe|cancel|end|quit)$/i.test(body.trim());
          if (optOutCommand) {
            if (leadId) {
              await admin.from("leads").update({ communication_opted_out_at: new Date().toISOString(), communication_opt_out_source: "whatsapp" })
                .eq("tenant_id", tenantId).eq("id", leadId);
              const { error: optOutActivityError } = await admin.from("lead_activities").insert({ tenant_id: tenantId, lead_id: leadId, activity_type: "whatsapp", subject: "Customer opted out of WhatsApp communication", body: "Customer sent an opt-out keyword.", metadata: { provider_message_id: message.id }, external_event_id: message.id, actor_user_id: null });
              if (optOutActivityError && optOutActivityError.code !== "23505") throw new Error(`Could not record WhatsApp opt-out activity: ${optOutActivityError.message}`);
            }
            const { error: optOutLogError } = await admin.from("communication_logs").insert({ tenant_id: tenantId, lead_id: leadId, channel: "whatsapp", direction: "inbound", status: "received", recipient: `+${from}`, message_body: "[Customer opt-out request]", provider: "whatsapp_cloud", provider_message_id: message.id, metadata: { opt_out: true, provider_timestamp: message.timestamp || null } });
            if (optOutLogError && optOutLogError.code !== "23505") throw new Error(`Could not store opt-out event: ${optOutLogError.message}`);
            processed++;
            continue;
          }
          if (!leadId) {
            const { data: stages } = await admin.from("lead_pipeline_stages").select("stage_key").eq("tenant_id", tenantId).eq("is_active", true).order("sort_order").limit(1);
            const stageKey = stages?.[0]?.stage_key || "new_lead";
            const { data: created, error: leadError } = await admin.from("leads").insert({
              tenant_id: tenantId,
              name: displayName.length >= 2 ? displayName : from,
              phone: `+${from}`,
              source: "whatsapp",
              source_detail: `whatsapp:${message.id}`,
              stage_key: stageKey,
              consent_at: new Date().toISOString(),
            }).select("id").single();
            if (leadError || !created) throw new Error(`Could not create WhatsApp lead: ${leadError?.message || "Unknown error"}`);
            leadId = created.id;
          } else {
            await admin.from("leads").update({ last_contacted_at: new Date().toISOString(), consent_at: existing?.consent_at || (existing?.communication_opted_out_at ? null : new Date().toISOString()) }).eq("tenant_id", tenantId).eq("id", leadId);
          }
          if (leadId) {
            const { error: activityError } = await admin.from("lead_activities").insert({
              tenant_id: tenantId, lead_id: leadId, activity_type: "whatsapp",
              subject: "Incoming WhatsApp message", body,
              metadata: { provider_message_id: message.id }, external_event_id: message.id, actor_user_id: null,
            });
            if (activityError && activityError.code !== "23505") throw new Error(`Could not record WhatsApp lead activity: ${activityError.message}`);
          }
          const { error: logError } = await admin.from("communication_logs").insert({
            tenant_id: tenantId,
            lead_id: leadId,
            channel: "whatsapp",
            direction: "inbound",
            status: "received",
            recipient: `+${from}`,
            message_body: body,
            provider: "whatsapp_cloud",
            provider_message_id: message.id,
            metadata: { message_type: message.type || "unknown", provider_timestamp: message.timestamp || null },
          });
          if (logError && logError.code !== "23505") throw new Error(`Could not store WhatsApp log: ${logError.message}`);
          processed++;
        }
      }
    }
    return NextResponse.json({ success: true, processed });
  } catch (error) {
    console.error("WhatsApp webhook processing failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Webhook processing failed" }, { status: 500 });
  }
}
