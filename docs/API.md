# API and Webhook Reference

All routes use the current deployment host and resolve the tenant on the server. Protected routes must not be called with service-role credentials from a browser.

| Method and path | Access | Purpose |
|---|---|---|
| `GET /api/health` | Public | Liveness only; reveals no infrastructure configuration |
| `GET /api/health/ready` | Public probe | Checks server Supabase credentials and database reachability; returns 503 when not ready |
| `POST /api/inquiries` | Public, validated and rate-limited | Stores a consented website enquiry |
| `POST /api/admin/properties/{id}/images` | Authenticated owner/admin/manager | Validates and stores one property image per request |
| `GET /api/admin/leads/export` | Owner/admin/manager | CSV export of workspace leads, capped at 10,000 records |
| `GET /api/admin/reports/export?from=YYYY-MM-DD&to=YYYY-MM-DD` | Owner/admin/manager | Workspace-timezone reporting export |
| `GET|POST /api/cron/process-automations` | Cron secret required | Processes outbox, notifications, reminders and retention cleanup |
| `GET /api/webhooks/whatsapp` | Meta verification challenge | Verifies the configured webhook token |
| `POST /api/webhooks/whatsapp` | Meta HMAC signature required | Processes WhatsApp messages and delivery events |
| `POST /api/ai/chat` | Public chat session, validated and rate-limited | Runs the tenant-configured AI assistant and allowlisted server tools |
| `GET /auth/callback` | Supabase Auth callback | Exchanges the auth code and accepts only a safe same-origin internal destination |

## API error conventions

- `400`: malformed or invalid request.
- `401`: no valid authentication/webhook/cron authorization.
- `403`: authenticated user or webhook does not have permission.
- `404`: tenant/record/feature unavailable or intentionally not exposed.
- `413`: request exceeds the documented byte limit.
- `415`: uploaded media signature or content type is unsupported.
- `429`: rate limit reached.
- `503`: service is not configured or a required dependency is unavailable.

Sensitive routes use `Cache-Control: no-store`. Server logs may contain operational error summaries; do not log raw secrets or full customer message bodies unnecessarily.


### `POST /api/privacy/requests`

Public, tenant-resolved privacy request intake. Accepts `name`, `email`, `request_type` (`access`, `export`, `correction` or `deletion`), optional `details`, `consent: "true"` and an optional honeypot field. The handler validates the request, rate-limits by tenant/IP/email and inserts through the server-only service role. It returns a generic success response; anonymous users cannot read request rows. Identity verification and fulfilment are manual workspace operations.
