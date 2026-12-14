import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const slug = process.env.NEXT_PUBLIC_TENANT_SLUG;
const name = process.env.DEFAULT_TENANT_NAME || "Your Real Estate Business";
const ownerEmail = process.env.OWNER_EMAIL;

if (!url || !serviceKey || !slug) {
  console.error("Missing required environment: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, NEXT_PUBLIC_TENANT_SLUG");
  process.exit(1);
}
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  console.error("NEXT_PUBLIC_TENANT_SLUG must use lowercase letters, numbers and single hyphens.");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
const { data: tenant, error: tenantError } = await supabase
  .from("tenants")
  .upsert({ slug, name }, { onConflict: "slug" })
  .select("id,name,slug")
  .single();

if (tenantError || !tenant) {
  console.error("Could not create or retrieve tenant:", tenantError?.message);
  process.exit(1);
}
console.log(`Workspace ready: ${tenant.name} (${tenant.slug})`);

if (!ownerEmail) {
  console.log("OWNER_EMAIL is not set. Create or invite an owner, then run this script again with OWNER_EMAIL to assign business_owner.");
  process.exit(0);
}

const normalizedEmail = ownerEmail.trim().toLowerCase();
const { data: userList, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
if (listError) {
  console.error("Could not look up the owner account:", listError.message);
  process.exit(1);
}
let owner = userList.users.find((user) => user.email?.toLowerCase() === normalizedEmail);

if (!owner) {
  const redirectTo = new URL("/auth/callback", process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000");
  redirectTo.searchParams.set("next", "/auth/update-password");
  const { data: invited, error: inviteError } = await supabase.auth.admin.inviteUserByEmail(normalizedEmail, { redirectTo: redirectTo.toString() });
  if (inviteError || !invited.user) {
    console.error("Could not invite owner. Configure Supabase Auth email delivery first:", inviteError?.message);
    process.exit(1);
  }
  owner = invited.user;
  console.log(`Owner invitation sent to ${normalizedEmail}.`);
}

const { error: membershipError } = await supabase.from("tenant_memberships").upsert({
  tenant_id: tenant.id,
  user_id: owner.id,
  role: "business_owner",
  is_active: true,
}, { onConflict: "tenant_id,user_id" });

if (membershipError) {
  console.error("Could not assign business_owner membership:", membershipError.message);
  process.exit(1);
}
console.log(`business_owner access assigned to ${normalizedEmail}.`);
console.log("Next: confirm the invite (if new), set a password, and sign in at /auth/login.");
