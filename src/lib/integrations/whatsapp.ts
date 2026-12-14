import "server-only";

export type WhatsAppTemplateRequest = {
  accessToken: string;
  phoneNumberId: string;
  apiVersion: string;
  to: string;
  templateName: string;
  languageCode: string;
  bodyParameters?: string[];
};

export async function sendWhatsAppTemplate(input: WhatsAppTemplateRequest) {
  const token = input.accessToken;
  if (!token) throw new Error("WhatsApp Cloud API access token is not configured for this workspace.");
  if (!/^\d{6,30}$/.test(input.phoneNumberId)) throw new Error("WhatsApp phone number ID is invalid.");
  if (!/^[a-zA-Z0-9_]{2,100}$/.test(input.templateName)) throw new Error("WhatsApp template name is invalid.");

  const components = input.bodyParameters?.length ? [{
    type: "body",
    parameters: input.bodyParameters.slice(0, 10).map((value) => ({ type: "text", text: value.slice(0, 500) })),
  }] : undefined;
  const response = await fetch(`https://graph.facebook.com/${encodeURIComponent(input.apiVersion)}/${encodeURIComponent(input.phoneNumberId)}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: input.to.replace(/\D/g, ""),
      type: "template",
      template: { name: input.templateName, language: { code: input.languageCode }, ...(components ? { components } : {}) },
    }),
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({})) as { messages?: Array<{ id?: string }>; error?: { message?: string; code?: number } };
  const messageId = result.messages?.[0]?.id;
  if (!response.ok || !messageId) {
    throw new Error(`WhatsApp provider rejected the request (${response.status}): ${String(result.error?.message || "Unknown provider error").slice(0, 300)}`);
  }
  return { provider: "whatsapp_cloud", messageId };
}
