import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicEnv } from "@/lib/env";

export function createClient() {
  const env = getSupabasePublicEnv();
  if (!env) throw new Error("Supabase is not configured. Add the public Supabase URL and key to your environment.");
  return createBrowserClient(env.url, env.key);
}
