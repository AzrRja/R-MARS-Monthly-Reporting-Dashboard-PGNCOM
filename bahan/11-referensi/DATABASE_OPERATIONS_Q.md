# DATABASE_OPERATIONS_Q — Database Safety + Backup/Restore (PLAN Q §4.2, §4.3)

Date: 2026-10-05 | PostgreSQL via Prisma 6.19.3. `migrate status`: clean, 3 migrations.

## Migration Safety

- History intact and additive-only (init → users/auth → Plan P audit log + nullable
  conflict columns + `REVIEWED` enum value). No resets, no destructive SQL.
- Production MUST use `prisma migrate deploy` (never `migrate dev`).
- FK behavior: `ReportDevice`/`ReportFile`/`PermitAttachment` cascade on report delete;
  `Device` is RESTRICT (master cannot be deleted while snapshots reference it);
  `ImportLog.reportId` SET NULL. Correct for snapshot immutability.
- Indexes exist on all FK + lookup columns (`subscribe_number`, `serial_number`,
  `alias_raw`, audit `(entityType,entityId)/(action,createdAt)/(actorUserId,createdAt)`).
- No speculative indexes added. No schema change in Plan Q1.

## Backup / Restore (Operational Requirement)

No automated backup infrastructure ships with the app — the following is REQUIRED
of the production environment (managed Postgres or host-level jobs):

- Nightly `pg_dump -Fc` (full, compressed) + WAL archiving if PITR is required.
- Retention: 30 daily + 12 monthly copies, off-host storage, encrypted at rest.
- Restore procedure: provision empty DB → `pg_restore -d` → `prisma migrate deploy`
  (must report "up to date") → verify counts (`Report`, `Device`, `ReportDevice`,
  `AuditLog`) + spot-check September snapshot hashes.
- Verification: quarterly restore drill to a staging host; record result.
- Pre-migration backup is mandatory before any future schema migration.
