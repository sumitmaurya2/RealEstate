/** Returns only same-origin absolute paths suitable for an authentication callback. */
export function safeInternalPath(candidate: string | null | undefined, fallback = "/admin") {
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//") || candidate.includes("\\")) {
    return fallback;
  }
  try {
    const base = new URL("https://internal.invalid");
    const resolved = new URL(candidate, base);
    if (resolved.origin !== base.origin || !resolved.pathname.startsWith("/")) return fallback;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return fallback;
  }
}
