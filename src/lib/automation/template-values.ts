export type MessageTemplateVariables = Record<string, string>;

/** Resolve approved WhatsApp template variables in the exact order stored for the template. */
export function resolveWhatsAppBodyParameters(parameters: unknown, variables: MessageTemplateVariables): string[] {
  const keys = Array.isArray(parameters) ? parameters.slice(0, 10) : ["name"];
  return keys.map((key) => variables[String(key)] ?? "");
}
