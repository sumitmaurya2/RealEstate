"use server";

import { randomBytes } from "node:crypto";
import { resolveTxt } from "node:dns/promises";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const domainSchema = z.string().trim().toLowerCase().regex(
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/,
  "Enter a valid domain without https://, a path or a port.",
);

function settingsError(message: string): never {
  redirect(`/admin/settings?error=${encodeURIComponent(message)}`);
}

export async function requestCustomDomainVerification(formData: FormData) {
  const { supabase, tenant, user } = await requireAdmin(["business_owner", "business_admin"]);
  const parsed = domainSchema.safeParse(formData.get("domain"));
  if (!parsed.success) settingsError(parsed.error.issues[0]?.message || "Enter a valid domain.");
  const domain = parsed.data.replace(/^www\./, "");
  const platformRoot = (process.env.NEXT_PUBLIC_TENANT_ROOT_DOMAIN || "").trim().toLowerCase().replace(/^www\./, "");
  if (platformRoot && (domain === platformRoot || domain.endsWith(`.${platformRoot}`))) {
    settingsError("Use a domain you own, not an ElvoraGo platform domain.");
  }
  if (tenant.custom_domain === domain && tenant.custom_domain_verified_at) {
    redirect("/admin/settings?domain=already_verified");
  }

  const { data: current, error: lookupError } = await supabase
    .from("domain_verification_requests")
    .select("id,status,expires_at,verification_token")
    .eq("tenant_id", tenant.id)
    .eq("domain", domain)
    .maybeSingle();
  if (lookupError) settingsError("Could not check existing domain verification requests.");
  if (current?.status === "pending" && new Date(current.expires_at).getTime() > Date.now()) {
    redirect(`/admin/settings?domain=pending&domain_name=${encodeURIComponent(domain)}`);
  }

  const token = `elvorago-domain-verification=${randomBytes(24).toString("hex")}`;
  const admin = createAdminClient();
  const { error } = await admin.from("domain_verification_requests").upsert({
    tenant_id: tenant.id,
    domain,
    verification_token: token,
    status: "pending",
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    verified_at: null,
    requested_by: user.id,
  }, { onConflict: "tenant_id,domain" });
  if (error) {
    const detail = error.code === "23505" ? "That domain already has a pending verification request in another workspace." : "Could not create the verification request.";
    settingsError(detail);
  }
  revalidatePath("/admin/settings");
  redirect(`/admin/settings?domain=pending&domain_name=${encodeURIComponent(domain)}`);
}

export async function verifyCustomDomainOwnership(formData: FormData) {
  const { supabase, tenant } = await requireAdmin(["business_owner", "business_admin"]);
  const parsed = domainSchema.safeParse(formData.get("domain"));
  if (!parsed.success) settingsError(parsed.error.issues[0]?.message || "Invalid domain.");
  const domain = parsed.data.replace(/^www\./, "");

  const { data: requestRow, error: requestError } = await supabase
    .from("domain_verification_requests")
    .select("id,verification_token,status,expires_at")
    .eq("tenant_id", tenant.id)
    .eq("domain", domain)
    .maybeSingle();
  if (requestError || !requestRow) settingsError("No verification request was found for this domain.");
  if (requestRow.status !== "pending") settingsError("This domain request is not pending. Request a new verification token.");
  if (new Date(requestRow.expires_at).getTime() <= Date.now()) {
    await createAdminClient().from("domain_verification_requests").update({ status: "expired" }).eq("id", requestRow.id);
    settingsError("The verification token expired. Request a new token.");
  }

  const recordName = `_elvorago-verification.${domain}`;
  let txtRecords: string[][];
  try {
    txtRecords = await resolveTxt(recordName);
  } catch {
    settingsError(`DNS TXT record not found yet. Add the record at ${recordName} and try again after DNS updates.`);
  }
  const publishedValues = txtRecords.map((parts) => parts.join(""));
  if (!publishedValues.includes(requestRow.verification_token)) {
    settingsError("The DNS TXT record does not match the verification token. Check the record name and value.");
  }

  const admin = createAdminClient();
  const { data: completed, error } = await admin.rpc("complete_tenant_domain_verification", {
    p_tenant_id: tenant.id,
    p_request_id: requestRow.id,
  });
  if (error || completed !== true) {
    settingsError(error?.message || "Domain verification could not be completed. The request may have expired.");
  }
  revalidatePath("/admin/settings");
  revalidatePath("/");
  redirect("/admin/settings?domain=verified");
}
