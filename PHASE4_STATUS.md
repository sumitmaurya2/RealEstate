 

# Phase 4 — AI Assistant & Intelligent Automation

**Implementation status:** Source implementation added. Live provider/database acceptance is deferred until the final project setup and testing pass, as requested.

## Implemented modules

1. **Public floating chatbot** — responsive chat widget, conversation continuity through an HTTP-only session cookie, configured assistant name/welcome copy, property cards and explicit contact-consent checkbox.
2. **Tenant-specific knowledge retrieval** — published tenant FAQs and published AI knowledge entries are supplied as reference context.
3. **Property search tool** — server-only structured search, constrained by tenant ID, `is_published = true` and `status = available`; supports purpose, category, city, locality, type, budget, bedroom and area filters; returns at most eight listing records and their available cover image/amenities.
4. **CRM lead capture tool** — validates supplied customer details; requires the explicit consent checkbox for the same request; creates a `new_lead` CRM record, adds optional property interest and activity/stage history, and leaves duplicate review to the existing Phase 2 database trigger.
5. **Human handover** — marks a conversation for handover and notifies active workspace owners, admins and managers through the Phase 3 notification inbox.
6. **Admin configuration** — enable/disable, assistant name, greeting, business-specific instructions, handover settings, per-session rate limit, and retention setting.
7. **Knowledge-base management** — tenant-scoped create, edit, publish/unpublish and delete.
8. **Usage monitoring and conversation inbox** — recent token counts, outcomes, handover count, last-message preview, CRM lead link, and conversation close action.
9. **AI provider abstraction** — server-side OpenAI Chat Completions-compatible fetch adapter with configurable base URL, model and key; no new SDK dependency.
10. **Site-visit requests from chat** — validates published/available property, future ISO datetime with timezone, consent and contact information; stores a `requested` visit (not confirmed), associates the CRM lead and notifies the assigned agent or workspace managers.
11. **Conversation privacy/retention** — HTTP-only visitor session, bounded context/history, usage counters, configurable conversation purge and cleanup of expired rate-limit keys.

## Database migration

`supabase/migrations/0004_phase4_ai_assistant.sql` adds:

- `ai_assistant_settings`
- `ai_knowledge_entries`
- `ai_conversations`
- `ai_messages`
- `ai_usage_events`
- `ai_rate_limits`
- `consume_ai_rate_limit(...)` and `purge_expired_ai_conversations(...)` service-role-only functions
- `ai.manage` permission and owner/admin/manager grants
- tenant seed defaults and AI Assistant lead source
- RLS policies for settings, knowledge entries and usage records
- service-role-only access for conversations, messages and rate-limit records

## Security and factuality controls

- The server resolves the active tenant from request host; all property, FAQ, knowledge, lead, conversation, message, notification and usage queries include the resolved tenant ID.
- The service role is used only inside server code after public tenant resolution. Public tool schemas are fixed and all tool arguments are validated before database actions.
- The property search only returns published, available properties; the model cannot directly query Supabase or arbitrary tools.
- Lead capture does not execute without `contactConsent: true` in the current request. Handover can happen without collecting personal details; it creates or links a CRM lead only when current-message consent and both name and phone are available.
- Duplicate detection remains a review flag; no automatic merge or overwrite occurs.
- Conversation tables are inaccessible to anon/authenticated PostgREST roles; manager pages/actions verify membership before using the service role.
- Provider credentials are environment-only. No provider key field is saved in database or exposed to the client.
- Rate limiting uses separate tenant-scoped SHA-256 buckets for the session hash and (when available) reverse-proxy IP; raw IP/session cookie are not written to the database. Configure a trusted reverse proxy so `x-real-ip` / `x-forwarded-for` cannot be client-spoofed.
- Chat turns use stable client message IDs; persisted assistant replies can be replayed, and database uniqueness prevents duplicate AI lead creation per conversation and duplicate visit requests per message under retries/concurrency.
- FAQ and knowledge retrieval is keyword-ranked and character-bounded before being sent to the model; recent chat history is also bounded. Property searches that filter by amenities scan up to 500 candidate listings and explicitly disclose that cap rather than claiming a global no-match result.
- The manager conversation inbox includes a bounded recent transcript so a human responder can see the context for a handover.

## Files added/changed

- `src/lib/ai/schemas.ts`
- `src/lib/ai/provider.ts`
- `tests/ai-validation.test.ts`
- `src/app/api/ai/chat/route.ts`
- `src/app/api/cron/process-automations/route.ts`
- `src/components/site/ai-chat-widget.tsx`
- `src/app/(site)/layout.tsx`
- `src/app/admin/ai-assistant/page.tsx`
- `src/app/admin/ai-assistant/actions.ts`
- `src/app/admin/knowledge-base/page.tsx`
- `src/app/admin/knowledge-base/actions.ts`
- `src/components/admin/admin-sidebar.tsx`
- `.env.example`
- `README.md`
- `supabase/migrations/0004_phase4_ai_assistant.sql`

## Source-level verification performed

- TypeScript transpile parser: **112 `.ts` / `.tsx` files, 0 syntax diagnostics**.
- Local import resolution: **0 unresolved relative or `@/` imports**.
- `package.json`, `tsconfig.json` and `vercel.json`: valid JSON.
- Source archive: ZIP integrity checked after creation.
- Full semantic typecheck, ESLint, Vitest, Next.js production build and live SQL/API tests were **not run**. `node_modules` is absent; dependency installation and service credentials are being deferred until all five phases have been implemented.

## Required final setup and acceptance

- Configure Supabase and apply migrations `0001`–`0004` in order.
- Add `AI_API_KEY`, `AI_MODEL` and (optionally) `AI_PROVIDER` / `AI_API_BASE_URL` to server environment variables.
- Confirm the selected provider supports function/tool calling with the configured model.
- Enable the assistant separately for each workspace.
- Populate and verify the business knowledge base; publish entries only after business review.
- Test property retrieval with cross-tenant fixtures, unavailable/unpublished records, and every supported filter.
- Test lead capture with/without the consent checkbox, invalid phone/email, duplicate phone, and optional property link.
- Test handover notification fan-out, conversation close, rate limiting and session continuity.
- Verify provider retention policies and complete applicable privacy/legal review for visitor chat and lead capture.
- Run full typecheck, lint, unit/integration/E2E tests and production build; none is claimed as passed here because project dependencies and credentials remain deferred.

## Known limitations / not claimed as complete

- This is an AI provider integration scaffold; no provider key/model was configured or contacted during implementation.
- Provider-compatible tool calling varies by provider/model; real endpoint compatibility must be tested with the selected service.
- Human handover is an in-app notification and conversation queue, not a live staffed chat or automatic email dispatch.
- The `handover_email` field is retained for future workflow use; this phase does not send a separate handover email.
- `conversation_retention_days` is enforced by the existing CRON_SECRET-protected automation worker, which purges expired conversation/message records in bounded batches and stale rate-limit keys while retaining token usage events for reports. Live scheduling and deletion behavior still require database verification.
- There is no vector database/embedding retrieval. FAQ and published knowledge entries are loaded as bounded tenant context; business content should remain concise.
- The chat only captures CRM contact details after explicit checkbox consent. Visitors can still ask general questions without providing personal information.
