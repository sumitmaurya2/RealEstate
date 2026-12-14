# Backup and Recovery Guide

## Scope

A recoverable deployment needs independent copies of:

1. PostgreSQL database content and schema (including migrations, CRM records, settings, automation state, AI conversation retention metadata and audit records).
2. Supabase Storage objects in `property-media` (the database backup contains object metadata/paths, not the photo bytes themselves).
3. Environment and secret configuration stored in the hosting provider's secret manager.
4. Deployment configuration, source revision and migration history.

## Backup policy to configure

The business owner/operator must choose and document RPO (maximum acceptable data loss) and RTO (maximum acceptable recovery time) based on its plan and Supabase hosting tier. Do not assume point-in-time recovery is enabled; confirm the selected plan and retention period in the Supabase dashboard.

Recommended operational controls:

- Keep automated database backups/PITR enabled where the selected Supabase plan supports it.
- Take an additional encrypted pre-release database backup before every production migration.
- Back up property media objects separately using a supported Storage/object export workflow.
- Keep backups encrypted, access-controlled and separate from the production project.
- Record backup time, source project, migration version, object count and operator.
- Never copy production secrets into backup archives or source control.

## PostgreSQL backup example

Run from a secured operator workstation with `pg_dump` installed and a database connection URL retrieved privately from Supabase:

```bash
umask 077
pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL" \
  --file "elvorago-db-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_restore --list elvorago-db-YYYYMMDDTHHMMSSZ.dump > backup-contents.txt
```

Use a shell secret manager or prompt for `DATABASE_URL`; do not put the connection string in shell history. The example filename is a placeholder.

## Restore rehearsal

1. Create an isolated recovery Supabase project or a protected non-production database.
2. Restore the selected backup using the matching PostgreSQL/Supabase extension environment. For a compatible database target:

```bash
pg_restore --clean --if-exists --no-owner --no-privileges \
  --dbname="$RESTORE_DATABASE_URL" \
  elvorago-db-YYYYMMDDTHHMMSSZ.dump
```

3. Reconcile Supabase-managed Auth, Storage, extension and role configuration according to the current Supabase restore procedure; a generic PostgreSQL restore is not a substitute for a platform-level project recovery.
4. Restore the property-media object bytes and confirm every database `storage_path` resolves.
5. Reapply/reconcile deployment environment variables using newly rotated secrets where required.
6. Confirm migration state, RLS policies, Auth redirects, Storage policies, cron configuration and webhook secrets.
7. Run health/readiness probes, tenant-isolation tests and the application acceptance checklist.
8. Record actual restore time and data-loss window; update the runbook and operator contacts.

## Recovery considerations

- Do not run a destructive restore into production until the incident lead has approved the target, backup timestamp and recovery plan.
- Preserve the affected environment for forensic review when compromise is suspected.
- Rotate service-role, database, cron, email, WhatsApp and AI credentials if they may have been exposed.
- After restore, verify automation outbox state to prevent replaying messages or events unintentionally. Review pending events and provider idempotency before enabling the cron worker.
- Validate AI conversation retention and any personal-data deletion requests against the legal retention policy.
- Do not claim recovery is complete until both database rows and uploaded media are verified.
