# Deployment Guide

## Runtime and repository preparation

- Node.js 22 or newer (the runtime pin is `.nvmrc`).
- npm 10 or newer.
- Use a maintained Linux deployment runtime and HTTPS.
- Before the first reproducible CI/deployment run, generate and commit `package-lock.json` with the agreed Node/npm toolchain. This project intentionally did not install dependencies or generate a lockfile during phased implementation; final setup was deferred until all five development phases were present.

After the lockfile has been committed, CI should use:

```bash
npm ci
npm run check
```

## Supabase setup

1. Create separate Supabase projects for development/staging and production.
2. Enable the Auth email delivery and redirect URLs for the deployed host(s).
3. Configure Storage and database backups according to `BACKUP_AND_RECOVERY.md`.
4. Link the CLI and apply migrations in order:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

Migration order:

1. `0001_phase1_foundation.sql`
2. `0002_phase2_crm.sql`
3. `0003_phase3_automation_communications_analytics.sql`
4. `0004_phase4_ai_assistant.sql`
5. `0005_phase5_security_operations.sql`
6. `0006_platform_domains_privacy.sql`

Do not apply Phase 5 on top of a partially applied earlier migration set. Back up the database before upgrading an existing environment.

## Initial workspace

Set the server-side bootstrap variables in a protected operator shell and run:

```bash
node scripts/bootstrap-tenant.mjs
```

`NEXT_PUBLIC_TENANT_SLUG` and `DEFAULT_TENANT_NAME` identify the initial workspace. `OWNER_EMAIL` invites or assigns the first business owner. The bootstrap script uses the service-role key; run it only from a trusted operator machine and remove it from the shell environment after completion.

## Required environment variables

Copy `.env.example` to `.env.local` for local development. Production values belong in the hosting provider's encrypted environment configuration.

| Variable | Exposure | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Browser/session Supabase key (legacy anon key fallback supported) |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret | Server-only privileged DB/Storage operations |
| `NEXT_PUBLIC_TENANT_SLUG` | Public | Local/preview fallback workspace slug |
| `NEXT_PUBLIC_TENANT_ROOT_DOMAIN` | Public | Workspace subdomain root, e.g. `elvorago.com` |
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical/invitation fallback origin; must be HTTPS in production |
| `DEFAULT_TENANT_NAME` | Server | Bootstrap workspace name |
| `OWNER_EMAIL` | Server | Initial owner invitation target |
| `CRON_SECRET` | Secret | Bearer secret for the scheduled automation worker |
| `PUBLIC_RATE_LIMIT_SALT` | Secret | HMAC salt for public enquiry throttle buckets (32+ characters); if absent, service-role key is used |
| `TRUST_PROXY_HEADERS` | Server | Set `true` only behind a trusted proxy that overwrites `x-real-ip`; Vercel is detected automatically |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Secret/config | Optional shared transactional email provider |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | Secret | Optional shared WhatsApp Cloud API configuration |
| `AI_API_KEY`, `AI_MODEL` | Secret/config | Optional server-side AI endpoint credentials/model |
| `AI_PROVIDER`, `AI_API_BASE_URL` | Server | AI provider label and HTTPS-compatible API base URL |

Workspace-specific provider keys can be provided using the documented `TENANT_{UUID_NO_HYPHENS}_...` environment variable convention in `.env.example`. Never store provider secrets in tenant JSON settings.

## Vercel deployment

1. Import the repository into Vercel.
2. Select Node.js 22 runtime.
3. Configure all required environment variables separately for Preview and Production.
4. Ensure the production Supabase Auth site URL and redirect allowlist match the deployed domain.
5. Deploy only after migrations are applied and the readiness endpoint returns HTTP 200.
6. Confirm `/api/health` returns 200 and `/api/health/ready` reports `ready`.
7. Confirm the Vercel Cron job from `vercel.json` runs every five minutes and includes `CRON_SECRET`.
8. Configure error monitoring/log collection and alerting before inviting customers.

For a non-Vercel host, configure an equivalent five-minute scheduler to call `GET /api/cron/process-automations` with `Authorization: Bearer $CRON_SECRET`. The endpoint must not be exposed to untrusted callers.

## Custom domains

- Workspace subdomains are resolved against `NEXT_PUBLIC_TENANT_ROOT_DOMAIN`.
- A custom domain is resolved only when it exactly matches a tenant's domain and `custom_domain_verified_at` is set.
- Complete an independent DNS ownership challenge before setting the verification timestamp. The existing operator workflow is documented in the project README; do not mark a domain verified merely because a user entered it in the admin form.
- Canonical links are generated from verified tenant domain configuration or the configured site origin, not raw request Host headers.

## Production release gates

- `npm run check` passes in CI.
- All migrations apply cleanly to staging.
- Tenant-isolation and role tests pass for every table and API route.
- Storage upload, delete and public-read policies are verified.
- Email, WhatsApp and AI integrations are either intentionally disabled or confirmed with real provider credentials and webhooks.
- Privacy/Terms pages are approved, the backup is verified and an operator has rehearsed recovery.

## Platform operations after migration 0006

After migrations `0001` through `0006` are applied, a trusted operator can provision the first platform administrator with:

```bash
node scripts/grant-platform-admin.mjs <auth-user-uuid>
```

The target user must already exist in Supabase Auth. The script requires `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the operator's shell and writes only the platform-admin grant. Never expose or commit the service-role key. Platform administrators sign in at `/platform`; workspace roles do not grant platform-wide access.

Workspace owners/admins request a custom domain in **Admin → Website settings**. Publish the displayed TXT record at `_elvorago-verification.<domain>` and select **Verify DNS ownership**. On a successful DNS proof the application marks the domain verified. The operator must still add the hostname to the hosting project (for example, Vercel), point the domain's normal traffic records to the hosting provider, configure Supabase Auth redirect URLs and verify HTTPS before routing customer traffic.

Public privacy requests are rate-limited and inserted by a server-side handler after resolving the active tenant from the request host. Managers review them at **Admin → Privacy requests**. Identity verification and the fulfilment of access/export/correction/deletion requests are manual legal/operational steps; the application records workflow status and does not automatically export or delete customer data. The public Privacy Policy remains a draft until the business/legal advisor completes provider, retention, contact and jurisdiction-specific disclosures.
