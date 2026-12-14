import "server-only";

export type EmailRequest = {
  apiKey: string;
  from: string;
  to: string;
  subject: string;
  html: string;
  text?: string;
};

export async function sendTransactionalEmail(input: EmailRequest) {
  if (!input.apiKey) throw new Error("Email provider API key is not configured for this workspace.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${input.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: input.from,
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({})) as { id?: string; message?: string; error?: string };
  if (!response.ok || !result.id) {
    throw new Error(`Email provider rejected the request (${response.status}): ${String(result.message || result.error || "Unknown provider error").slice(0, 300)}`);
  }
  return { provider: "resend", messageId: result.id };
}
