# DATABASE_RELEASE_S — Database Release Check (PLAN S §7)

Date: 2026-10-06 | `prisma validate`: valid. `migrate status`: 3 migrations, up to date.

## History & Safety

1. `20261002093120_init_r_mars_raw_only_plan_g` — raw-only domain (reports, devices,
   snapshots, import logs, conflicts, files, permits).
2. `20261005063639_add_users_auth_n1` — `User` + `UserRole`.
3. `20261005075338_plan_p_audit_log_and_conflict_resolution` — `AuditLog` table +
   `REVIEWED` enum value + 4 nullable conflict columns. Additive-only.

No destructive reset, no dev-only migration, no data deletion. FK behavior
protects snapshots (`Device` RESTRICT while referenced; report children CASCADE;
`ImportLog.reportId` SET NULL). Indexes on all FK + lookup + audit columns.
No business `@unique` on alias/subscribe/serial (BLOCKED B10/B11 — intentional).
All mutations transactional (`$transaction` import + resolution paths).

## Production Procedure

1. Backup database (BACKUP_RESTORE_S.md). 2. Deploy application artifact.
3. `prisma migrate deploy`. 4. Verify `migrate status` clean + row counts.
5. Smoke test (login → import preview → report validate). NEVER `migrate reset`;
   never delete production data.
