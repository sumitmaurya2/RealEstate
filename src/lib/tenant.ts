import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { getTenantSlug } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export type Tenant = {
  id: string;
  name: string;
  slug: string;
  custom_domain?: string | null;
  custom_domain_verified_at?: string | null;
  logo_url: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  timezone?: string | null;
  website_settings: Record<string, unknown> | null;
  seo_settings?: Record<string, unknown> | null;
};

type RequestTenantSelector = {
  host: string;
  subdomainSlug: string;
  fallbackSlug: string;
};

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

async function getRequestTenantSelector(): Promise<RequestTenantSelector> {
  let host = "";
  try {
    const headerStore = await headers();
    const rawHost = headerStore.get("host") || "";
    if (rawHost) host = new URL(`http://${rawHost}`).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    // Build tooling and non-request contexts may not have request headers.
  }

  const rootDomain = (process.env.NEXT_PUBLIC_TENANT_ROOT_DOMAIN || "")
    .trim()
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/^\.+|\.+$/g, "");

  let subdomainSlug = "";
  if (rootDomain && host.endsWith(`.${rootDomain}`)) {
    const candidate = host.slice(0, -(rootDomain.length + 1));
    if (candidate && !candidate.includes(".")) subdomainSlug = candidate;
  }

  const isLocalOrPreview = !host
    || host === "localhost"
    || host === "127.0.0.1"
    || host === "[::1]"
    || host.endsWith(".vercel.app")
    || (!!rootDomain && host === rootDomain);

  return {
    host,
    subdomainSlug,
    fallbackSlug: isLocalOrPreview ? getTenantSlug() : "",
  };
}

async function findTenantByRequest(supabase: ServerSupabase, publicOnly: boolean): Promise<Tenant | null> {
  const selector = await getRequestTenantSelector();

  const lookup = async (column: "custom_domain" | "slug", value: string): Promise<Tenant | null> => {
    if (!value) return null;

    if (publicOnly) {
      let query = supabase.from("tenants")
        .select("id,name,slug,custom_domain,custom_domain_verified_at,logo_url,phone,email,address,timezone,website_settings,seo_settings")
        .eq(column, value);
      if (column === "custom_domain") query = query.not("custom_domain_verified_at", "is", null);
      const { data, error } = await query
        .eq("is_active", true)
        .eq("website_enabled", true)
        .maybeSingle();
      if (error) {
        console.error(`Tenant lookup by ${column} failed`, error.message);
        return null;
      }
      return data as unknown as Tenant | null;
    }

    let query = supabase.from("tenants").select("*").eq(column, value);
    if (column === "custom_domain") query = query.not("custom_domain_verified_at", "is", null);
    const { data, error } = await query.maybeSingle();
    if (error) {
      console.error(`Tenant lookup by ${column} failed`, error.message);
      return null;
    }
    return data as unknown as Tenant | null;
  };

  // Exact custom-domain mapping takes precedence over subdomain and development fallback.
  const byDomain = await lookup("custom_domain", selector.host);
  if (byDomain) return byDomain;

  const bySubdomain = await lookup("slug", selector.subdomainSlug);
  if (bySubdomain) return bySubdomain;

  return lookup("slug", selector.fallbackSlug);
}

export const getPublicTenant = cache(async (): Promise<Tenant | null> => {
  try {
    const supabase = await createClient();
    const tenant = await findTenantByRequest(supabase, true);
    return tenant as Tenant | null;
  } catch (error) {
    console.error("Tenant configuration unavailable", error);
    return null;
  }
});

type TenantMembership = {
  tenant_id: string;
  user_id: string;
  role: string;
  is_active: boolean;
};

type AuthenticatedUser = NonNullable<
  Awaited<ReturnType<ServerSupabase["auth"]["getUser"]>>["data"]["user"]
>;

type TenantMembershipContext = {
  supabase: ServerSupabase;
  user: AuthenticatedUser | null;
  tenant: Tenant | null;
  membership: TenantMembership | null;
};

export async function requireTenantMembership(
  allowedRoles?: string[],
): Promise<TenantMembershipContext> {
  const supabase = await createClient();
  const { data, error: userError } = await supabase.auth.getUser();
  const user = data.user;

  if (userError || !user) {
    return { supabase, user: null, tenant: null, membership: null };
  }

  const tenantResult = await findTenantByRequest(supabase, false);
  const tenant: Tenant | null = tenantResult as Tenant | null;
  if (!tenant) return { supabase, user, tenant: null, membership: null };

  const { data: membershipData } = await supabase
    .from("tenant_memberships")
    .select("tenant_id,user_id,role,is_active")
    .eq("tenant_id", tenant.id)
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  const membership = membershipData as TenantMembership | null;

  if (!membership || (allowedRoles && !allowedRoles.includes(membership.role))) {
    return { supabase, user, tenant, membership: null };
  }
  return { supabase, user, tenant, membership };
}
