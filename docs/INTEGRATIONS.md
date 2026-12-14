# Integration Setup Guide

## Supabase Auth and Storage

- Configure the production site URL and exact callback URLs in Supabase Auth.
- Verify invite emails arrive and the callback returns users to the requested same-origin admin page.
- The `property-media` bucket is public and limited to JPG/PNG/WebP/AVIF images up to 5 MB. Use it only for public property photos.
- Verify the authenticated upload route rejects non-managers, cross-tenant property IDs, oversized files and MIME/signature mismatches.

## Email (Resend)

1. Verify the sender domain/address with the provider.
2. Add `RESEND_API_KEY` and `RESEND_FROM_EMAIL` as server secrets, or use the tenant-specific API key variable.
3. Configure the workspace email integration and approved message templates.
4. Trigger a test notification with a controlled recipient.
5. Verify the provider message ID, failure logs and delivery behavior. Never equate API acceptance with inbox delivery.

## WhatsApp Business Cloud API

1. Configure a Meta app, WhatsApp Business Account and phone number.
2. Store the access token, app secret and webhook verification token in server secrets.
3. Configure the workspace phone-number ID and Graph API version.
4. Register `/api/webhooks/whatsapp` as the callback and subscribe to message/status events.
5. Verify the GET challenge and POST `X-Hub-Signature-256` behavior.
6. Use approved utility templates and confirm parameter order exactly matches the Meta template.
7. Test STOP/opt-out, retries, duplicate provider IDs, failed delivery and re-consent before enabling workflows.

## AI provider

1. Configure `AI_API_KEY`, `AI_MODEL`, and optional `AI_PROVIDER` / `AI_API_BASE_URL` as server secrets/configuration.
2. Use HTTPS for production endpoints and a model that supports the required Chat Completions-style tool calling.
3. Keep the workspace assistant disabled until a test provider call succeeds.
4. Test only tenant-local property results and ensure sold, unavailable, unpublished and cross-tenant records are never returned.
5. Verify consent-gated lead capture, human handover, visitor rate limits, retention and provider data-retention terms.
6. Enable the assistant per workspace only after the knowledge base has been reviewed by that business.

## Cron

Vercel schedules `/api/cron/process-automations` every five minutes. The route verifies `Authorization: Bearer <CRON_SECRET>`. Configure the equivalent protected scheduler if not using Vercel. Confirm the worker reports successful runs, drains pending events, retries failures and purges expired rate-limit and AI conversation records in bounded batches.
