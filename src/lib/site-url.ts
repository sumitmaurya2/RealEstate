import "server-only";
import { getPublicTenant } from "@/lib/tenant";
import { getSiteUrl } from "@/lib/utils";

function verifiedHttpsDomain(value: string | null | undefined) {
  if (!value) return null;
  try {
    const candidate = new URL(`https://${value.trim().toLowerCase()}`);
    if (candidate.protocol !== "https:" || candidate.username || candidate.password || candidate.port || candidate.pathname !== "/") return null;
    if (candidate.hostname !== value.trim().toLowerCase()) return null;
    return candidate.origin;
  } catch {
    return null;
  }
}

function configuredSiteOrigin() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (!configured) {
    if (process.env.NODE_ENV === "production") throw new Error("NEXT_PUBLIC_SITE_URL is required when no verified tenant domain can be resolved.");
    return getSiteUrl();
  }
  const parsed = new URL(configured);
  if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:") {
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTPS in production.");
  }
  return parsed.origin;
}

/**
 * Resolve canonical URLs from verified tenant configuration, never from the request Host
 * or X-Forwarded-Host header (both can be spoofed on a misconfigured reverse proxy).
 */
export async function getCurrentSiteUrl() {
  const tenant = await getPublicTenant();
  const verifiedCustomDomain = tenant?.custom_domain_verified_at
    ? verifiedHttpsDomain(tenant.custom_domain)
    : null;
  if (verifiedCustomDomain) return verifiedCustomDomain;

  const rootDomain = (process.env.NEXT_PUBLIC_TENANT_ROOT_DOMAIN || "").trim().toLowerCase();
  if (tenant && rootDomain && /^[a-z0-9.-]+$/.test(rootDomain) && !rootDomain.startsWith(".") && !rootDomain.endsWith(".")) {
    return `https://${tenant.slug}.${rootDomain}`;
  }

  return configuredSiteOrigin();
}
