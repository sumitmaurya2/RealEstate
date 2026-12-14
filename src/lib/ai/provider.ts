import "server-only";

type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
};

type ToolDefinition = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export type ProviderUsage = { prompt_tokens?: number; completion_tokens?: number };
export type ProviderReply = {
  message: ChatMessage;
  usage?: ProviderUsage;
  model: string;
};

export function getAiProviderConfig() {
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  if (!apiKey || !model) return null;
  const baseUrl = (process.env.AI_API_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  if (!/^https:\/\//i.test(baseUrl) && process.env.NODE_ENV === "production") {
    throw new Error("AI_API_BASE_URL must use HTTPS in production.");
  }
  return { apiKey, model, endpoint: `${baseUrl}/chat/completions`, provider: process.env.AI_PROVIDER || "openai_compatible" };
}

export async function createAssistantCompletion(
  messages: ChatMessage[],
  tools: ToolDefinition[],
): Promise<ProviderReply> {
  const config = getAiProviderConfig();
  if (!config) throw new Error("AI provider is not configured. Set AI_API_KEY and AI_MODEL on the server.");

  const response = await fetch(config.endpoint, {
    method: "POST",
    headers: {
      authorization: `Bearer ${config.apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      ...(tools.length ? { tools, tool_choice: "auto", parallel_tool_calls: false } : {}),
      temperature: 0.2,
      max_tokens: 900,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(35_000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    const error = new Error(`AI provider returned HTTP ${response.status}.`);
    Object.assign(error, { code: `provider_http_${response.status}`, detail: detail.slice(0, 500) });
    throw error;
  }

  const data = await response.json() as {
    choices?: Array<{ message?: ChatMessage }>;
    usage?: ProviderUsage;
    model?: string;
  };
  const message = data.choices?.[0]?.message;
  if (!message || (typeof message.content !== "string" && !message.tool_calls?.length)) {
    throw new Error("AI provider returned an empty or unsupported response.");
  }
  return { message, usage: data.usage, model: data.model || config.model };
}
