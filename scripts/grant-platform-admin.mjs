import { createClient } from "@supabase/supabase-js";

const [userId] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey || !userId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
  console.error("Usage: node scripts/grant-platform-admin.mjs <auth-user-uuid> with NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY set.");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
const { data, error: lookupError } = await supabase.auth.admin.getUserById(userId);
if (lookupError || !data.user) {
  console.error("Auth user could not be found:", lookupError?.message || "No user returned");
  process.exit(1);
}
const { error } = await supabase.from("platform_admins").upsert({ user_id: userId }, { onConflict: "user_id" });
if (error) {
  console.error("Could not grant platform admin access:", error.message);
  process.exit(1);
}
console.log(`Platform administrator access granted to ${data.user.email || userId}.`);
console.log("Sign in at /platform. Keep the service-role key server-side and remove it from the shell/session after use.");
