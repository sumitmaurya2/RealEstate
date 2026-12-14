# Testing and Release Acceptance

## Local automated checks

After final setup has generated `package-lock.json` and installed dependencies:

```bash
npm ci
npm run security:check
npm run typecheck
npm run lint
npm test
npm run build
```

`npm run check` executes the same sequence. Unit tests run with Vitest. The security source check is a guardrail, not a penetration test or dependency vulnerability scanner.

## Required integration tests

- Auth: invite, callback, sign-in, sign-out, expired session and inactive membership.
- Tenant isolation: create at least two tenants and verify cross-tenant reads/writes fail for every tenant table, Storage object and API/action.
- Roles: owner, admin, manager, agent and no-membership; direct PostgREST calls must obey the same restrictions as the UI.
- Properties: CRUD, publishing, filtering, image signature validation, 5 MB limit, cover selection, ordering and storage cleanup.
- CRM: public enquiry -> lead, duplicate review, assignment, pipeline transitions, task lifecycle, site visits and activity timeline.
- Automation: idempotent event creation, concurrent claiming, retries/backoff, reminder markers, preferences and no duplicate sends.
- Messaging: provider acceptance vs delivery, webhook signature, duplicate webhook, opt-out, failure, retry and re-consent.
- AI: exact tenant property grounding, unavailable listings excluded, knowledge source scope, consent, idempotency, rate limits, retention and handover.
- Privacy: export/deletion request handling, retention and legal disclosures.
- Operations: health/readiness, cron authorization, backup and restore, media recovery and deploy rollback.

## End-to-end journeys

1. Visitor searches for an available property and submits an enquiry.
2. Enquiry is created and appears in the CRM with the correct tenant and property relationship.
3. Manager assigns the lead; the agent sees only authorized data.
4. Agent logs communication, creates a follow-up and schedules a site visit.
5. Worker issues the right reminder and communications are accurately logged.
6. Agent moves the lead through the pipeline and converts or marks it lost with a reason.
7. Reports reflect stage history and the selected workspace-local date range.
8. Visitor uses AI, receives grounded property recommendations, consents to lead capture or requests human handover.

## Live security test matrix

Run RLS tests using independent authenticated users and direct SQL/API requests, not only the rendered UI. Include negative assertions for every table and storage operation. Record the Supabase project, migration versions, role, test fixture, expected result, actual result and test date. Do not certify production readiness until failures are fixed and the complete matrix has been repeated.
