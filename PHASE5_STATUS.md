# Phase 5 — Production Hardening, Security & Deployment

> **Historical phase report.** This snapshot records the initial Phase 5 implementation. The final integration subsequently added migration `0006_platform_domains_privacy.sql` (platform Super Admin, custom-domain DNS ownership verification and privacy-request workflow), and updated the source checks. See [`FINAL_ACCEPTANCE.md`](./FINAL_ACCEPTANCE.md) for the authoritative combined-project status as of 1 December 2026.

ployment

## Delivery status

**Phase 5 source implementation delivered. Final acceptance and production certification are pending.**

This phase hardens and documents the integrated Phase 1–4 application. Per the project owner's instruction, package installation, lockfile generation, Supabase setup, migrations, provider credentials, live testing and deployment are deferred until the complete five-phase source implementation is present.

## 1. Features implemented

### Security and access controls

- Global Content Security Policy and security headers: HSTS in production, `X-Content-Type-Options`, Referrer Policy, frame protections, Permissions Policy and Cross-Origin Opener Policy.
- Same-origin authentication callback redirect validation.
- Canonical site URL resolution from verified tenant custom-domain/subdomain configuration rather than untrusted request Host headers.
- Private/no-store response headers for admin, auth and API routes; health and readiness endpoints do not cache or disclose secrets/raw provider errors.
- Readiness probe that checks core Phase 5 schema reachability without returning database errors or credentials.
- Bounded streaming request-body readers with byte ceilings independent of `Content-Length`.
- Database-backed tenant-scoped public enquiry rate limits; only HMAC digests of IP/phone identifiers are stored.
- AI reverse-proxy IP rate-limit identifiers use the same server-side HMAC approach. Proxy IP headers are trusted only in Vercel or with explicit trusted-proxy configuration.
- Authenticated property image upload route with request/file size limits, MIME allowlist, file-signature verification, server-generated storage names and tenant/property authorization.
- CSV export cells neutralize spreadsheet formula prefixes.
- WhatsApp webhook body size/shape limits, signature validation and timing-safe verification-token comparison; cron bearer secret comparison is timing-safe.
- Environment files excluded from source control except `.env.example`; no server secrets are exposed through `NEXT_PUBLIC_` example variables.

### Database hardening

Migration `0005_phase5_security_operations.sql` adds:

- A server-only per-tenant public request rate-limit table and atomic fixed-window consume function.
- A bounded cleanup function for expired rate-limit buckets.
- Minimal row-change audit triggers for workspace, membership, property/media, lead, task, visit, integration, automation, messaging-template and AI knowledge/settings records. Audit metadata stores changed field names and actor context, not changed field values, customer notes, message bodies or secrets.
- Browser-role restrictions on mutation of audit logs.
- A partial unique index ensuring at most one cover image per property.

### Operations and documentation

- Reproducible Node/npm runtime requirements and setup/deployment checklist.
- Database and Storage backup/recovery runbook, including restore rehearsal steps.
- Security operations and incident-response guidance.
- Admin and agent usage guides.
- API and integration references.
- Testing, acceptance and troubleshooting runbooks.
- `npm run security:check` source guardrail and a combined `npm run check` command for the final environment.

## 2. Files/modules created or changed

Key Phase 5 additions:

- `src/lib/security/rate-limit.ts`
- `src/lib/security/file-validation.ts`
- `src/lib/security/csv.ts`
- `src/lib/security/redirect.ts`
- `src/lib/security/request-body.ts`
- `src/app/api/admin/properties/[id]/images/route.ts`
- `src/app/api/health/ready/route.ts`
- `scripts/security-check.mjs`
- `tests/phase5-security.test.ts`
- `supabase/migrations/0005_phase5_security_operations.sql`
- `.nvmrc`
- `docs/SECURITY.md`
- `docs/DEPLOYMENT.md`
- `docs/BACKUP_AND_RECOVERY.md`
- `docs/ADMIN_GUIDE.md`
- `docs/AGENT_GUIDE.md`
- `docs/API.md`
- `docs/INTEGRATIONS.md`
- `docs/TESTING.md`
- `docs/TROUBLESHOOTING.md`

Other changes include `next.config.ts`, `src/proxy.ts`, public enquiry/AI/WhatsApp/cron/export/auth routes, property image manager, `.gitignore`, `.env.example`, `package.json` and `README.md`.

## 3. Database changes

- New ordered migration: `supabase/migrations/0005_phase5_security_operations.sql`.
- The initial Phase 5 migration order was `0001` → `0002` → `0003` → `0004` → `0005`; the final integration adds `0006_platform_domains_privacy.sql` after these five migrations.
- Static source scan finds 38 declared public tables and explicit `ENABLE ROW LEVEL SECURITY` statements for all 38.
- Static source scan finds no declared `SECURITY DEFINER` function without a fixed `search_path`.
- **The migrations have not been applied to a Supabase project and no live RLS behavior is claimed as verified.**

## 4. Integrations

No external provider was activated or contacted during this phase. Supabase, Resend, WhatsApp, AI-provider, Vercel Cron, domain DNS, monitoring and backup services require real credentials and configuration during final setup. The readiness endpoint and integration adapters are code-level components only until connected and tested.

## 5. Tests and validations performed

| Validation | Result |
|---|---|
| TypeScript/TSX syntax parser | 118 files, 0 syntax diagnostics |
| Local relative and `@/` import scan | 118 source/test files, 0 unresolved imports |
| JSON configuration parse | `package.json`, `tsconfig.json`, `vercel.json` valid |
| Standalone security utility checks | 18 assertions passed |
| `npm run security:check` | 65 passed, 0 failed |
| Static RLS declaration scan | 38/38 declared public tables enabled |
| Static SECURITY DEFINER scan | No missing fixed `search_path` found |

The standalone utility checks exercised CSV formula neutralization, image signature acceptance/rejection, safe filenames, same-origin redirect filtering, and streamed body byte caps.

## 6. Not run / not yet verified

- `npm install` / `npm ci`; no `package-lock.json` was generated because dependency setup was deliberately deferred.
- Full semantic `tsc --noEmit` typecheck, ESLint, Vitest and Next.js production build.
- SQL parser or live PostgreSQL/Supabase migration execution.
- Direct Supabase RLS tests with two or more tenants and every role.
- Supabase Auth, Storage upload/delete/public-read behavior, concurrent cover image writes and backup/restore rehearsal.
- Real email, WhatsApp, AI provider delivery/tool calling and webhook verification against provider services.
- Browser/mobile accessibility and end-to-end tests, concurrency/load tests, dependency vulnerability scan, penetration test and production monitoring.
- Vercel deployment, custom-domain DNS validation and live health/readiness check.

## 7. Known limitations / remaining work

- The source is not production-certified until all checks in `docs/TESTING.md` and `docs/DEPLOYMENT.md` are completed in staging and production.
- The final integration adds a limited `/platform` Super Admin console for workspace overview and suspension/reactivation. A broader centralized cross-tenant operations suite is not implemented.
- The final integration implements a DNS TXT ownership challenge. Operators must still add the verified domain to the hosting project, route DNS, configure TLS and update Supabase Auth redirect allow-lists.
- Privacy/Terms pages are draft templates. The final integration adds privacy-request intake and manager review, but identity verification and fulfilment (including any export/deletion action) remain manual. Market-specific legal approval, cookie/consent review and retention policy sign-off remain necessary.
- Monitoring/error alerting, dependency scanning, load testing, penetration testing and restore rehearsal require selected external services and operators.
- Property media is a public listing-photo bucket. Private customer or transaction documents must not be uploaded there.
- Audit triggers intentionally retain field names and actor context, not historical field values; they are a minimal operational audit trail, not a full immutable event-sourcing system.

## 8. Phase completion status

**Phase 5 source implementation: delivered.**

**Phase 5 acceptance: pending final environment setup and integration testing.**

All five development-phase source packages are now represented in the integrated repository. The project is ready for the owner's final setup pass: install dependencies and commit the lockfile, configure Supabase, apply migrations 0001–0006 in staging, execute the complete test and security matrix, connect selected providers, rehearse backups, and only then consider production deployment.
