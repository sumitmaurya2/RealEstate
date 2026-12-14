import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv, getSupabaseServiceKey } from "@/lib/env";

export function createAdminClient() {
  const env = getSupabasePublicEnv();
  const serviceKey = getSupabaseServiceKey();
  if (!env || !serviceKey) {
    throw new Error("Server Supabase credentials are missing. Configure SUPABASE_SERVICE_ROLE_KEY on the server.");
  }
  return createSupabaseClient(env.url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
