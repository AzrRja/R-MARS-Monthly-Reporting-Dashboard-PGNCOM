# BACKUP_RESTORE_S — Backup / Restore Procedure (PLAN S §8)

Date: 2026-10-06 | Status: OPERATIONAL_REQUIREMENT (no in-repo automation).

## Backup

- Full: `pg_dump -Fc -h <host> -U <user> -d <db> -f rmars-$(date +%F).dump`
  (nightly recommended) + WAL archiving if point-in-time recovery required.
- Location: off-host encrypted storage, separate from application disk.
- Retention: 30 daily + 12 monthly. Encryption at rest required.
- Generated DOCX artifacts (`generated/`) are reproducible from DB + template;
  include them in file backup where cheap, but DB is the source of truth.

## Restore

1. Provision empty database. 2. `pg_restore -d <db> <dump>`.
3. `prisma migrate deploy` (must report up-to-date). 4. Verify counts
   (`Report/Device/ReportDevice/AuditLog`) + September snapshot hash
   `55c840e5…` + active report template hash `8a766773…`. 5. Smoke test login + report read.

## RPO / RTO

- RPO: ≤ 24h with nightly dumps (≤ PITR window if WAL enabled).
- RTO: ≤ 4h for restore + verification on equivalent hardware.
- Drill: quarterly restore to staging, record result.
