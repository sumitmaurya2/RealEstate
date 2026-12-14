# ElvoraGo Real Estate Platform

A multi-tenant real estate website, CRM and AI-enabled business-management platform developed by **ElvoraGo Tech Solutions**.

## Implemented phases: 1–5 (final integration and live acceptance pending)

This repository contains the integrated Phase 1 public website/property foundation, Phase 2 CRM/sales operations, Phase 3 automation/communications/analytics, Phase 4 AI assistant and Phase 5 security/operations hardening. Migration `0006_platform_domains_privacy.sql` adds the platform Super Admin console, DNS ownership verification and privacy-request workflow. All source files and six ordered PostgreSQL migrations are included. A final environment setup attempt was made on 1 December 2026; `npm install` timed out before packages could be downloaded, so no package lockfile was generated and semantic build/test results remain pending.

### Phase 1 — Foundation, public website and property management

- Next.js App Router, React and TypeScript application foundation.
- Responsive public website with Home, Properties, Property Details, About, Team, Services, Locations, Testimonials, FAQs, Contact, Privacy and Terms pages.
- Supabase Auth session refresh and protected business workspace.
- Request-host tenant resolution for custom domains and configured workspace subdomains; local/preview tenant slug fallback.
- Multi-tenant PostgreSQL schema with tenant-aware foreign keys, data-driven role-permission mappings and RLS policies.
- Property CRUD, publishing controls, search, filters, pagination and property image uploads/reordering/cover selection.
- Tenant business profile, homepage content and SEO settings.
- Public property enquiry capture with server-side validation and consent.
- Sitemap, robots.txt, health endpoint, validation tests and setup documentation.

### Phase 2 — CRM, lead management and sales operations

- Tenant-scoped leads, pipeline stages and lead-source catalog with initial defaults.
- Existing and new website enquiries are converted into individual CRM leads, linked to interested properties, and retained in the original `inquiries` table. A phone match is flagged for review; records are never silently merged.
- Lead list with search, filtering, sorting, pagination, assignment, priority, duplicate-review status and manager-authorized CSV export.
- Lead detail page with requirement editing, multi-property interest, stage history, notes, communication logs, call/WhatsApp/email actions and assignment changes.
- Configurable nine-stage sales pipeline with board and table views.
- Follow-up tasks with due date/time, status, priority, assignment and activity logging.
- Site visits with scheduling, rescheduling, status/outcome capture and calendar/agenda plus list views.
- Team invitations through Supabase Auth, membership role changes and active/inactive controls, agent workload summaries and property-to-agent assignment.
- Workspace timezone setting used when interpreting and displaying task/visit times.
- PostgreSQL tenant-aware foreign keys, role/assignment policies and RLS-backed scoping for leads, activities, tasks and site visits.

Notifications, event-driven workflows, automatic round-robin assignment, external message delivery, analytics/reporting and AI features remain scheduled for Phases 3 and 4.

### Phase 3 — Automation, communication and analytics

- Recipient-scoped in-app notifications with mark-read actions, unread counts and per-user delivery/event preferences.
- PostgreSQL outbox events created transactionally for new leads, lead assignments/stage changes, task creation/assignment/completion and site-visit scheduling/changes.
- Protected worker endpoint with atomic `SKIP LOCKED` event claiming, retry/backoff, stale-lock recovery, event/rule execution history and Vercel Cron scheduling every five minutes.
- Default automation rules for new lead notifications, initial contact tasks, lead assignment, task assignment, visit changes, visit confirmations and lead conversion; managers can add, enable/disable and delete supported rules.
- Follow-up/task due and overdue reminders and site-visit approaching reminders. Reminder markers allow the scheduled worker to progress through successive batches and are reset when a task or visit is rescheduled/reopened.
- Resend transactional email adapter and official WhatsApp Business Cloud API template adapter; templates are tenant-scoped, provider credentials remain server-side, and customer messaging requires recorded consent and no opt-out.
- WhatsApp webhook verification with raw-body HMAC signature checks, inbound message capture, delivery/status updates, STOP-style opt-out handling, provider-message idempotency and communication history.
- Tenant-scoped integration settings, provider delivery/error records and manager-editable message templates. Internal WhatsApp is not used as a staff notification channel.
- Database-computed analytics for leads, sources, stages, agent conversion, properties, tasks, site visits, lost reasons and property interest; date filters use workspace timezone and CSV exports require manager permissions. Conversion and lost metrics are derived from recorded pipeline-stage history (not general lead edits), and cohort conversion is distinguished from conversions occurring in the selected period.
- A `0003_phase3_automation_communications_analytics.sql` migration adds the notification/automation/communications/reporting schema, RLS, provider settings and report RPC.

External provider delivery remains inactive until each workspace has valid server-side credentials, sender configuration and (for WhatsApp) approved templates and Meta webhook setup. Provider acceptance is recorded as `sent`; `delivered`/`read` is only set from a provider webhook. No SMS gateway or external calendar synchronization is activated in this phase.

## Technology

- Next.js 16.4 / React 19.3 / TypeScript
- Tailwind CSS 4
- Supabase Auth, PostgreSQL, RLS and Storage
- Zod validation
- Vitest unit tests

## Requirements

- Node.js 22 or newer
- npm 10 or newer
- A Supabase project

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` and set:

   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` fallback)
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only; never expose it to browser code)
   - `NEXT_PUBLIC_TENANT_SLUG` (lowercase workspace slug used for localhost/preview fallback)
   - `NEXT_PUBLIC_TENANT_ROOT_DOMAIN` (optional platform root domain for slug subdomains such as `acme.elvorago.com`)
   - `DEFAULT_TENANT_NAME`
   - `OWNER_EMAIL`
   - `NEXT_PUBLIC_SITE_URL` (canonical/invitation fallback; canonical URLs use verified tenant domain configuration, not raw request Host headers)
   - `CRON_SECRET` (long random server-side secret protecting `/api/cron/process-automations`)
   - `RESEND_API_KEY` and `RESEND_FROM_EMAIL` (optional shared fallback; workspace-specific API keys can use `TENANT_<UUID_NO_HYPHENS>_RESEND_API_KEY`)
   - `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET` and `WHATSAPP_VERIFY_TOKEN` (optional shared fallback; workspace-specific token can use `TENANT_<UUID_NO_HYPHENS>_WHATSAPP_ACCESS_TOKEN`)
   - `PUBLIC_RATE_LIMIT_SALT` (32+ character server-only random secret for HMAC-hashed enquiry rate-limit keys; service-role key is fallback)
   - `TRUST_PROXY_HEADERS` (`true` only behind a trusted reverse proxy that overwrites `x-real-ip`; Vercel is detected automatically)
   - `AI_API_KEY`, `AI_MODEL` and optional `AI_PROVIDER` / `AI_API_BASE_URL` (server-only Phase 4 configuration)

3. Apply the database migration to the Supabase project. With the Supabase CLI:

   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push
   ```

   For a new workspace, apply migrations in order: `0001_phase1_foundation.sql`, `0002_phase2_crm.sql`, `0003_phase3_automation_communications_analytics.sql`, `0004_phase4_ai_assistant.sql`, `0005_phase5_security_operations.sql` and `0006_platform_domains_privacy.sql`. With the Supabase CLI, `supabase db push` applies the ordered migrations. Alternatively, execute each SQL file in numeric order in the Supabase SQL Editor. The migrations add the Phase 1 schema and public `property-media` bucket, CRM tables and enquiry-to-lead conversion, notifications and automation outbox, communication integrations, webhook logs and analytics/reporting, AI assistant/conversation/knowledge tables, then server-only rate limits and minimal audit triggers, followed by platform administrator controls, DNS proof-of-ownership requests and privacy request handling. Never skip or reorder migrations.

4. Configure Supabase Auth:

   - Enable email/password sign-in.
   - Set the site URL to your local URL during development.
   - Add `http://localhost:3000/auth/callback` to allowed redirect URLs.
   - Configure SMTP/email delivery before relying on invitations or password recovery.

5. Bootstrap the first business workspace and owner membership:

   ```bash
   node --env-file=.env.local scripts/bootstrap-tenant.mjs
   ```

   The script creates or reuses the tenant. If `OWNER_EMAIL` is not already registered, it sends a Supabase invitation; otherwise it assigns the existing account the `business_owner` role. Confirm the invitation and set the account password before signing in.

6. Start the app:

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`. The public website resolves the workspace by the request hostname: an exact `custom_domain` mapping first, then a workspace slug under `NEXT_PUBLIC_TENANT_ROOT_DOMAIN`. `NEXT_PUBLIC_TENANT_SLUG` is only a local/preview fallback. The business dashboard is at `/admin` and login is at `/auth/login`. Configure each custom hostname in DNS, your hosting provider and Supabase Auth redirect allow-list. Custom-domain routing is deliberately disabled until ownership has been verified and `custom_domain_verified_at` has been set by a trusted platform operator; do not mark a domain verified based only on a tenant-submitted value. After completing an independent DNS ownership challenge, the operator can set the timestamp with `update public.tenants set custom_domain_verified_at = now() where slug = 'your-workspace-slug';`.

## Verification commands

```bash
npm run security:check
npm run typecheck
npm run lint
npm test
npm run build
```

After `package-lock.json` is created and committed during final setup, use `npm ci && npm run check` in CI and release pipelines.

A successful local build does not verify a live Supabase project, email delivery, production storage policies, or production tenant isolation. Those require project credentials and tests against the configured Supabase environment.

## Project structure

```text
src/
  app/
    (site)/                 Public website routes
    admin/                  Protected business workspace
    auth/                   Supabase login and callback
    api/                    Enquiry, health, authorized exports, cron worker and WhatsApp webhook endpoints
  components/
    admin/                  Dashboard and property tools
    properties/             Listing cards, filters and enquiry form
    site/                   Public header and footer
    ui/                     Shared UI primitives
  lib/
    supabase/               Browser, server and admin clients
    security/               Request limits, upload checks, CSV and redirect guards
    validation/             Zod input schemas
    auth.ts                 Workspace authorization helpers
    date-time.ts            Tenant-timezone conversion/formatting helpers
    automation/             Outbox event processor and notification dispatcher
    integrations/           Server-side Resend and WhatsApp Cloud API adapters
    tenant.ts               Public tenant lookup and membership checks
    properties.ts           Tenant-scoped property queries
supabase/
  migrations/               PostgreSQL schema and RLS migration
scripts/                    Workspace bootstrap and platform-admin provisioning utilities
tests/                      Validation and regression unit tests
FINAL_ACCEPTANCE.md         Final integrated source and release-gate report
```

## Security notes

- The browser only receives the Supabase public/anonymous key. The service-role key is used only by the bootstrap script and the server-only team invitation workflow; it must never be exposed to browser code.
- Public property queries are constrained to the configured tenant and published, available listings.
- Tenant membership and role checks are enforced in server layouts/actions and PostgreSQL RLS policies. The role-to-permission matrix is stored in `role_permissions`. The separate `/platform` Super Admin console uses a dedicated `platform_admins` allow-list; workspace Owner/Admin roles do not grant platform access.
- CRM records use tenant-aware composite foreign keys and RLS; agents are restricted to assigned leads and related task/visit records. Server actions also validate same-workspace active-member assignment.
- Possible duplicate leads are flagged by normalized phone number and can be reviewed by a manager. No automatic merging or deletion of duplicate leads is performed.
- CSV exports are manager-gated, capped at 10,000 leads per request and neutralize spreadsheet formula prefixes.
- The public enquiry route validates streamed request bodies and consent before writing through the authenticated Supabase context; database policy validates the tenant and property relationship.
- Enquiry throttling uses tenant-scoped database counters with HMAC-hashed IP/phone keys; raw IPs and phone values are not stored in the rate-limit table.
- Property images are uploaded through an authenticated server route that checks membership, size, MIME allowlist and file signatures before storage.
- A server-only readiness endpoint checks that the full Phase 5 schema is reachable without returning secrets or raw DB errors.
- The `property-media` bucket is public so published website listing photos can load directly. Do not store identity documents, contracts or other private files in this bucket.
- Privacy and Terms pages are drafts and must be reviewed and completed by the business/legal advisor before production.
- Phase 5 adds baseline audit triggers and operational runbooks. Formal security review, live audit/RLS verification, backup/restore rehearsal, load tests, production monitoring and end-to-end acceptance remain outstanding release gates.
- `/platform` is a distinct platform Super Admin console. Its access is provisioned through `scripts/grant-platform-admin.mjs`; workspace owner/admin roles do not imply platform access.
- Custom-domain activation requires a DNS TXT ownership proof through Admin → Website settings. After verification, the domain must still be added to the hosting project, routed to the host, and approved in Supabase Auth redirect settings.
- Public privacy requests are accepted through `/api/privacy/requests` and reviewed by workspace managers in Admin → Privacy requests. Identity verification and fulfilment are recorded manually; the software does not automatically export or delete customer data.

## External integrations

Email and WhatsApp integration adapters are implemented but default to disabled. To activate Resend, configure a verified sender and server-only API key in the deployment environment, then enable the provider in the workspace Integrations page. To activate WhatsApp, configure a Meta app secret, webhook verification token, phone number ID, access token and approved utility template; register `/api/webhooks/whatsapp` with Meta and subscribe to message/status changes. The webhook validates `X-Hub-Signature-256` against the raw request body. Customer-initiated inbound messages create/attach a CRM lead and activity; STOP, STOPALL, UNSUBSCRIBE, CANCEL, END and QUIT set the opt-out flag. Re-consent must be recorded before restarting automated communication. Provider secrets are never written to database fields.

Vercel Cron is configured in `vercel.json` to call `/api/cron/process-automations` every five minutes. Set `CRON_SECRET` as an environment variable; the worker uses it as a bearer token. On non-Vercel hosts, configure an equivalent scheduler. Automated sends are currently limited to utility templates and are sent only when the provider integration is enabled, a template is active, the customer has recorded consent and no opt-out is present. Marketing templates are not sent until channel-specific marketing consent and unsubscribe handling are implemented. Message template variables for email/WhatsApp are `name`, `business_name`, `property_title` and `scheduled_at`; the WhatsApp parameter list must match the approved Meta template's placeholder order. Provider acceptance is not delivery confirmation; webhook statuses update the communication log.

No SMS gateway, external calendar synchronization or LLM provider is activated in Phase 3. Team invitations use Supabase Auth and require a correctly configured server-side service-role key and SMTP/email delivery. The AI assistant is implemented in Phase 4; see the AI assistant section below.

## Current verification status

The final integration pass on 1 December 2026 reports: TypeScript parser **140 source/config/test files, 0 syntax diagnostics**; local import scan **140 files, 0 unresolved imports**; `npm run security:check` **72 passed, 0 failed**; all 40 declared public tables have explicit RLS enablement in the six migrations; and `node --check scripts/grant-platform-admin.mjs` passed. Package, TypeScript and Vercel configuration JSON files parse successfully.

`npm install --no-audit --no-fund` was attempted but timed out before dependencies could be downloaded. No `node_modules` directory or `package-lock.json` was generated. A global `tsc --noEmit` attempt could not complete because Next.js, React, Supabase, Zod, Node and Vitest dependency/type packages are unavailable; it exposed and led to fixes for an undefined WhatsApp template-variable path and an ESM-incompatible `__dirname` in `vitest.config.ts`. ESLint, Vitest, a successful semantic typecheck, Next.js production build, live Supabase migrations, browser workflows, provider delivery, tenant-isolation tests, live Auth/Storage checks, penetration testing and backup restoration are therefore **not verified**. This is an integrated source deliverable, not a deployed or production-certified service. See `FINAL_ACCEPTANCE.md` for the authoritative final verification and remaining acceptance steps.

## Phase 4 — AI assistant

Phase 4 adds a tenant-scoped public AI property assistant. The assistant is disabled by default for each workspace and must be explicitly enabled under **Admin → AI Assistant**. Manage its business facts under **Admin → AI Knowledge Base**.

### Provider configuration

The server-side assistant uses an OpenAI Chat Completions-compatible endpoint and tool calling. Configure these variables in the deployment environment (never in browser code and never in database fields):

- `AI_PROVIDER` — provider label used in usage records (default `openai_compatible`).
- `AI_API_BASE_URL` — API base URL (default `https://api.openai.com/v1`).
- `AI_API_KEY` — secret provider key.
- `AI_MODEL` — model name supported by the configured endpoint.

No AI provider key is required to build or run the rest of the application. With no key configured, the admin page reports the missing setup and the public widget does not submit requests.

### AI behavior and safeguards

- Property searches run on the server and are constrained to the current tenant's published, available listings.
- Property cards link to the canonical property detail page and show only returned listing fields.
- FAQs and published knowledge-base entries are tenant-specific reference material; they are keyword-ranked and bounded before they are sent to the model, and they are not treated as instructions.
- Lead capture requires the visitor to check the explicit contact-consent box in the same chat message. The server validates the contact details, records consent, creates the CRM lead and associates an optional currently available property.
- Existing Phase 2 duplicate detection flags matching phone numbers for manual review; the assistant does not merge records.
- Human handover changes the conversation status and notifies active business owners, admins, managers and, when available, the linked lead's assigned agent. A handover can proceed without collecting contact details; it links to a CRM lead only when the visitor has consented in the current message and supplied name/phone.
- Chat session cookies are HTTP-only; the database stores a session hash, not the raw cookie or visitor IP. Separate database-backed per-tenant session and reverse-proxy IP rate-limit buckets prevent simple cookie rotation from bypassing limits. Configure trusted proxy headers on self-hosted deployments. The existing CRON_SECRET-protected worker enforces the configured conversation retention period and removes stale rate-limit keys in bounded batches.
- Visitor chat turns use idempotency IDs. Database uniqueness prevents duplicate AI leads per conversation and duplicate site-visit requests per turn; assistant replies are cached for safe request retries. The public widget discloses AI processing and warns visitors not to share passwords or payment information.
- FAQ/knowledge entries and recent history are keyword-ranked or bounded before model submission. Amenity search scans a maximum of 500 candidate listings and tells the assistant when the result is bounded. The manager inbox shows a limited recent transcript for handover review.
- Conversation and message tables are service-role-only. Admin conversation review runs only after workspace membership/role verification.
- Usage events track provider/model, status, token counts and duration; conversation content is not copied into usage events.

Apply `supabase/migrations/0004_phase4_ai_assistant.sql` after migrations `0001`–`0003`.


## Phase 5 — Production hardening, security and operations

Phase 5 adds security headers and a production CSP, same-origin Auth callback validation, canonical URL generation from verified tenant configuration, no-store handling for protected routes, hardened health/readiness endpoints, bounded request-body reads, HMAC-hashed database-backed public enquiry rate limits, server-side image signature validation, property-cover uniqueness, minimal row-change audit triggers, and cleanup of expired public rate-limit buckets in the protected cron worker.

New migrations: `supabase/migrations/0005_phase5_security_operations.sql` and `supabase/migrations/0006_platform_domains_privacy.sql`. Apply in numeric order after migrations 0001–0004. New operational documentation is in `docs/`: security, deployment, backup/recovery, admin guide, agent guide, API reference, integrations, testing and troubleshooting.

Source guardrail: `npm run security:check`. After network access is available, run `npm install` to generate `package-lock.json`, then commit the lockfile. For repeatable installs use `npm ci && npm run check`. `npm run check` runs security source checks, TypeScript typecheck, ESLint, Vitest and the production build.

The project remains **not production-certified** until full dependencies are locked/installed, all six migrations are applied to staging, every role and tenant boundary is tested directly against Supabase, provider integrations are confirmed, backups are restored in a rehearsal, and legal/privacy pages are approved.
