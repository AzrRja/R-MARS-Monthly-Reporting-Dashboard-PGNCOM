# USER_GUIDE_S — Operator & User Guide (PLAN S §30)

Date: 2026-10-06 | Release: R-MARS v1.0.0-rc.1

## ADMIN

1. Login (`/login`) → Dashboard. 2. Imports → Choose CSV/XLSX → Preview
   (verify 75 rows, schema valid, hash) → Import → result counts.
3. Conflicts → review code/field/existing vs incoming → Keep (preserve master),
   Accept source (confirm; snapshots untouched), or Reviewed (acknowledge).
4. Reports → open September report → Validate (expect READY, 2.3
   BLOCKED_WITH_RAW non-fatal) → Generate → Files → Download DOCX.
5. Audit Trail (`/audit`) → filter by action/entity, verify actor + result.

## PIC

Login → Reports (review/validate/generate per policy) → Conflicts
(review + resolve ADMIN/PIC) → Audit read. No import/preview, no user admin.

## VIEWER

Login → Dashboard/Reports view-only → download in-scope generated files.
No import, no resolve, no generate buttons visible.

## OPERATOR

- Deploy/health/backup/rollback: DEPLOYMENT_RUNBOOK_S.md, ROLLBACK_RUNBOOK_S.md,
  BACKUP_RESTORE_S.md. Health `GET /health`, readiness `GET /ready`.
- Logs: app console (warn/error) + `AuditLog` for business trail
  (LOGGING_OPERATIONS_S.md). Smoke: `SMOKE_USER/PASS BASE_URL=… node scripts/smoke-release.js`.
- Troubleshooting: 401 → re-login; 403 → wrong role; 409 on resolve/generate →
  already done/in-progress, refresh; `SCHEMA_INVALID` → fix source file;
  `FILE_REJECTED` → extension/size/encoding; DB down → `/ready` 503, restore DB.
