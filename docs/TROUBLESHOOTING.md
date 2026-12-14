# Troubleshooting

## Supabase not configured / readiness returns 503

- Confirm the public URL/key and server-only service-role key are present in the deployed environment.
- Check for whitespace or copied placeholder values.
- Confirm the deployment has been restarted/redeployed after environment changes.
- Run migrations 0001–0006 in order and inspect server logs; the readiness endpoint intentionally does not expose raw database errors.

## User can sign in but cannot open the workspace

- Verify the request host resolves to the intended tenant.
- Confirm the user's `tenant_memberships` row exists, is active and has the intended role.
- Confirm the custom domain has completed DNS verification and `custom_domain_verified_at` was set only after ownership proof.
- Check the Supabase Auth redirect allowlist.

## Property image upload fails

- Confirm the user is an owner, business admin or manager.
- Confirm the property belongs to the current workspace.
- Confirm the file is a real JPEG, PNG, WebP or AVIF and is at most 5 MB.
- Verify the `property-media` bucket and Storage RLS policies from migration 0001.
- Review the upload route log for Storage availability; do not make the bucket private without updating the public listing image delivery design.

## Enquiries are rate-limited or return 503

- Confirm migration 0005 is applied and `consume_public_rate_limit` is executable by `service_role`.
- Configure `PUBLIC_RATE_LIMIT_SALT` (32+ random characters) or ensure the service-role key is configured.
- If self-hosted, set `TRUST_PROXY_HEADERS=true` only when a trusted reverse proxy overwrites `x-real-ip` and direct app access is blocked.
- Review counter values by tenant using an authorized operator session; raw IP and phone values are not stored.

## Cron worker returns 401/500

- Confirm the request uses the exact bearer `CRON_SECRET` and the value exists in the runtime environment.
- Confirm all migrations are applied, particularly 0003, 0004 and 0005.
- Inspect server logs for event/provider errors; the public response is intentionally generic.
- Review stuck automation event locks and delivery logs before retrying events manually.

## WhatsApp webhook verification fails

- Confirm the exact callback URL and verify token in Meta.
- Confirm `WHATSAPP_APP_SECRET` matches the Meta app and the raw-body signature is not altered by a proxy.
- Check that the inbound phone-number ID matches one enabled workspace integration.
- Verify template approval, parameter order, provider status callback subscription and opt-out state.

## AI assistant is unavailable

- Confirm the feature is enabled for the intended workspace.
- Confirm `AI_API_KEY`, `AI_MODEL` and optional base URL are present and the selected model supports tool calls.
- Confirm the configured endpoint uses HTTPS in production.
- Review provider status/error logs without copying tokens or customer conversations into public issue reports.
- Keep the assistant disabled until the provider and grounded property-search tests pass.

- A platform user cannot access `/platform` until a trusted operator has granted the user's existing Supabase Auth UUID with `node scripts/grant-platform-admin.mjs <auth-user-uuid>` after applying migration 0001.
- A custom domain remains inactive until its exact `_elvorago-verification.<domain>` TXT record is visible to DNS resolution and the hosting provider is configured separately.
- Public privacy requests require `SUPABASE_SERVICE_ROLE_KEY` and `PUBLIC_RATE_LIMIT_SALT` (or a sufficiently long service-role key fallback) on the server; request records are visible only to workspace users with `privacy.manage`.
