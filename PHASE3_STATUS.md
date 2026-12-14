# Phase 3 implementation status — automation, communication and analytics

**Project:** ElvoraGo Real Estate Platform  
**Development owner:** ElvoraGo Tech Solutions  
**Status:** Phase 3 source implementation delivered; provider activation, migrations and final project-wide acceptance are deferred until after Phase 5, per the project owner's instruction.

## Implemented modules

### Notifications

- Tenant-scoped `notifications` inbox with recipient-only access, unread counts, mark-one-read and mark-all-read actions.
- Per-user preferences for in-app/email channels and individual event types.
- Notification navigation badge and workspace-timezone timestamps.
- Notification rows use a unique tenant/user/dedupe key so repeated queue delivery does not create duplicate in-app items.
- Internal email notification delivery is optional and uses the server-side Resend integration only when the member opted in and the integration is enabled.

### Automation and background processing

- Durable PostgreSQL automation outbox populated in the same transaction as lead, task and site-visit changes.
- Event coverage includes lead creation, lead assignment, stage changes, task creation/assignment/completion and site-visit scheduling/updates.
- Atomic `claim_automation_events` function uses `FOR UPDATE SKIP LOCKED`; stale processing locks can be recovered after ten minutes.
- Protected `/api/cron/process-automations` endpoint validates `CRON_SECRET`, claims events, records each rule execution, and retries failures with a bounded backoff/attempt count.
- `vercel.json` schedules the worker every five minutes. Other hosting providers must configure an equivalent scheduler.
- Default rules cover new-lead notifications, initial contact task creation, lead assignment, task assignment, site-visit updates/confirmation and lead conversion.
- Managers can create, enable/disable and delete rules using the supported action set.
- Due/overdue task and approaching-site-visit reminders use per-record markers so successive worker runs progress through large batches. Marker values are reset when tasks are rescheduled/reopened and visits are rescheduled/reactivated.

### Communication integrations

- Server-only Resend transactional email adapter and official WhatsApp Business Cloud API template adapter.
- Tenant-specific provider settings and message templates; API secrets are never stored in `integration_settings` or exposed to the browser.
- Environment-key resolution supports a shared credential or a workspace-specific key derived from the tenant UUID. The configurable Graph API default is v26.0 based on Meta's currently listed Graph API versions.
- Customer send actions require an enabled provider, active utility template, recorded customer consent and no opt-out timestamp. Marketing-category sends are skipped until channel-specific marketing consent and unsubscribe handling are implemented.
- Template variables supported by the processor: `name`, `business_name`, `property_title` and `scheduled_at`. WhatsApp body parameters are configurable in exact order and must match the already-approved Meta template placeholders.
- WhatsApp webhook verification uses `X-Hub-Signature-256` HMAC over the raw request body. It records inbound messages, updates send/delivery/read/failure status, handles STOP-style opt-out keywords and avoids duplicate provider messages/lead activities by provider message ID.
- Communication logs distinguish provider acceptance (`sent`) from delivery confirmation (`delivered` or `read`).
- Staff WhatsApp notifications are deliberately not used; staff get in-app and optional email notifications.

### Analytics and reports

- Tenant-authorized `get_tenant_report_metrics` PostgreSQL function aggregates actual database records for lead totals, new/qualified/converted/lost, source and stage distribution, agent conversion, properties, tasks, visits, property interest and lost reasons.
- Analytics page supports a date range up to 366 days interpreted in the workspace timezone.
- CSV report export is manager-gated and escapes spreadsheet formula prefixes.
- Conversion reporting is event-based: cohort conversion counts leads created in the selected period that have a recorded transition to a won stage; `converted_in_period` counts distinct leads with a won-stage transition during the selected period. Lost-lead counts and lost reasons use transitions into a stage marked `is_lost`, not the lead's general `updated_at`, so unrelated edits do not rewrite historical results.
- Reports and UI show real aggregate results; no fabricated sample statistics are introduced.

## Database changes

- New migration: `supabase/migrations/0003_phase3_automation_communications_analytics.sql`.
- Adds notification preferences/inbox, automation rules/events/executions, message templates, integration settings and communication logs.
- Adds customer communication opt-out fields to leads, due/overdue/visit reminder markers, external webhook-event identifiers on lead activities and uniqueness indexes for provider-message idempotency.
- Adds tenant-scoped RLS policies and role permissions for notifications, automation, communications, integrations and reports.
- Adds outbox triggers, new-tenant defaults seeding, service-role queue-claim RPC and permission-checked analytics RPC.

## Files and major modules added or changed

- `supabase/migrations/0003_phase3_automation_communications_analytics.sql` — Phase 3 schema, triggers, RLS, permissions, queue RPC and report RPC.
- `src/lib/automation/processor.ts` — event-to-rule processor and supported actions.
- `src/lib/automation/notifications.ts` — notification inbox and optional internal email dispatch.
- `src/lib/integrations/email.ts` — Resend adapter.
- `src/lib/integrations/whatsapp.ts` — WhatsApp Business Cloud API template adapter.
- `src/app/api/cron/process-automations/route.ts` — protected scheduled worker and reminders.
- `src/app/api/webhooks/whatsapp/route.ts` — signature-verified webhook, inbound leads/activity, opt-out and status updates.
- `src/app/api/admin/reports/export/route.ts` — authorized aggregate CSV export.
- `src/app/admin/notifications/` and `src/app/admin/notification-settings/` — inbox and preferences.
- `src/app/admin/automation/` — manager automation-rule management and execution history.
- `src/app/admin/communications/` — communication history and message-template management.
- `src/app/admin/integrations/` — tenant email/WhatsApp settings with env-secret readiness checks.
- `src/app/admin/analytics/page.tsx` — reporting dashboard and date filters.
- `src/app/admin/leads/actions.ts` and lead details — customer consent/opt-out recording.
- `src/components/admin/admin-sidebar.tsx` and `src/app/admin/layout.tsx` — Phase 3 navigation and unread notification count.
- `vercel.json` and `.env.example` — scheduled worker and server-side integration configuration.
- `README.md` — Phase 3 setup and integration documentation.

## Validation performed in this environment

- TypeScript/TSX syntax parser: **101 `.ts` / `.tsx` files parsed; zero syntax diagnostics**.
- `package.json` and `vercel.json`: valid JSON.
- Static source review covered tenant scoping, notification recipient boundaries, secret storage, event claims/retries, task/visit assignee resolution, WhatsApp webhook HMAC verification, message idempotency, consent/opt-out checks, report authorization and CSV formula escaping.
- Analytics query review was updated to derive won/lost counts and lost reasons from `lead_stage_history` and the pipeline stage flags rather than mutable lead `updated_at` or current-stage fields.
- Source package and migration have not been executed against a real Supabase/PostgreSQL project.

## Not verified yet — intentionally deferred to final project-wide pass

- Dependency installation, semantic TypeScript typecheck, ESLint, Vitest and Next.js production build.
- Applying migrations `0001`, `0002` and `0003` against a live Supabase project; PostgreSQL migration syntax/behavior is not certified by a live run in this environment.
- Live outbox concurrency, worker retry behavior, notification RLS, webhook signature tests, two-tenant isolation and role matrix tests.
- Resend sender-domain verification and real send/delivery events.
- Meta Business account, phone number, access token, webhook subscription, template approval and inbound/outbound WhatsApp delivery.
- Vercel Cron or alternative scheduler execution in a deployed environment.
- Browser/E2E testing of notification preferences, automation setup, communication templates, reports and export.

## Known implementation bounds

- Provider integrations are disabled by default. Credentials, sender domains, approved templates and real webhook subscriptions are external prerequisites; the source code does not claim they are activated.
- WhatsApp webhook verification uses one configured Meta app secret and verify token for the deployment. For separate Meta apps per tenant, use a tenant-aware secret manager and app-to-tenant signing-key resolution before onboarding those tenants.
- A WhatsApp approved template must be configured in Meta first. Its body-parameter list in the admin template screen must exactly match the approved template's placeholder count and order.
- The scheduler processes bounded batches (up to 250 due tasks, 250 overdue tasks and 250 visits per run); reminder markers make later runs advance to remaining records.
- Internal email notification sending is optional and must be enabled per user; it uses the same verified Resend sender.
- SMS delivery, external calendar synchronization, a centralized WhatsApp inbox and AI workflows are not included in Phase 3; AI assistant and lead qualification are Phase 4.

## Phase completion status

**Phase 3 implementation:** Delivered in source code and migration form.  
**Phase 3 acceptance:** Pending final dependency, database, provider, security and end-to-end validation after Phase 5 implementation, per the project owner's instruction.  
**Next phase:** Phase 4 — AI assistant and intelligent automation.
