import "server-only";

import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { createAdminClient } from "@/lib/supabase/admin";

function rateLimitSecret() {
  const secret = process.env.PUBLIC_RATE_LIMIT_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || secret.length < 32) {
    throw new Error("Configure PUBLIC_RATE_LIMIT_SALT (at least 32 characters) or a valid Supabase service-role key.");
  }
  return secret;
}

/**
 * Only trust proxy-provided addresses when the deployment platform overwrites them
 * (Vercel) or the operator explicitly confirms a trusted reverse proxy is in place.
 */
export function getTrustedClientIp(request: Request): string | null {
  const trustProxy = process.env.VERCEL === "1" || process.env.TRUST_PROXY_HEADERS === "true";
  if (!trustProxy) return null;

  const candidate = request.headers.get("x-real-ip")?.trim() || "";
  return isIP(candidate) ? candidate : null;
}

export function hashRateLimitIdentifier(tenantId: string, purpose: string, value: string) {
  return createHmac("sha256", rateLimitSecret())
    .update(`${tenantId}:${purpose}:${value}`)
    .digest("hex");
}

async function consume(tenantId: string, purpose: string, value: string, limit: number, windowSeconds: number) {
  const admin = createAdminClient();
  const bucketHash = hashRateLimitIdentifier(tenantId, purpose, value);
  const { data, error } = await admin.rpc("consume_public_rate_limit", {
    p_tenant_id: tenantId,
    p_bucket_hash: bucketHash,
    p_request_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) throw new Error(`Public rate-limit service failed: ${error.message}`);
  return data === true;
}

/** Tenant-scoped limits. Only keyed digests are persisted; raw IPs and phone numbers are not. */
export async function isInquiryRateLimited(request: Request, tenantId: string, phone: string) {
  const ip = getTrustedClientIp(request);
  const normalizedPhone = phone.replace(/\D/g, "");

  if (ip && await consume(tenantId, "inquiry-ip", ip, 12, 10 * 60)) return true;
  if (await consume(tenantId, "inquiry-phone", normalizedPhone, 3, 10 * 60)) return true;
  return false;
}

export async function isPrivacyRequestRateLimited(request: Request, tenantId: string, email: string) {
  const ip = getTrustedClientIp(request);
  const normalizedEmail = email.trim().toLowerCase();
  if (ip && await consume(tenantId, "privacy-ip", ip, 8, 60 * 60)) return true;
  if (await consume(tenantId, "privacy-email", normalizedEmail, 3, 24 * 60 * 60)) return true;
  return false;
}
