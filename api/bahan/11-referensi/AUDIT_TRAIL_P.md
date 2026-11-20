# AUDIT_TRAIL_P — R-MARS (PLAN P §4–§7, §15, §17–§18)

Date: 2026-10-05

## Model

`AuditLog` (`audit_logs`, migration `20261005075338_plan_p_audit_log_and_conflict_resolution`):
`id, actorUserId, actorRole, action (AuditAction enum), entityType, entityId,
metadata JSON (sanitized), ipAddress?, userAgent?, createdAt`. Indexed on
`(entityType,entityId)`, `(action,createdAt)`, `(actorUserId,createdAt)`.

Central action set (`src/audit/audit-actions.ts`): `IMPORT_PREVIEW`,
`IMPORT_EXECUTED`, `IMPORT_REUSED`, `CONFLICT_DETECTED`, `CONFLICT_RESOLVED`,
`REPORT_VALIDATED`, `REPORT_GENERATED`, `REPORT_ARCHIVED`. Same enum in Prisma.

## Actor Rule (§4)

Actor always derives from server auth context (`JwtStrategy` → `req.user` →
`actorFromRequest`). Controllers reject any `decidedBy`/`actorUserId`/`actorRole`
in the body with `ACTOR_SPOOFING_BLOCKED`. `AuditService.sanitizeMetadata`
drops password/secret/token/jwt/cookie/DATABASE_URL/GOTENBERG keys; IP capped
64 chars, UA 256.

## Emission Points (§17–§18 + report hooks)

| Action | Where | Metadata |
|---|---|---|
| `IMPORT_PREVIEW` | `DeviceImportService.previewDevices` (actor required) | fileName, fileHash, rowCount, validRows, schemaValid |
| `IMPORT_EXECUTED` | in-transaction, same commit as devices | fileName, fileHash, inserted/skipped/failed/conflicts, status |
| `IMPORT_REUSED` | idempotent re-hit (no mutation) | reusedImportId, fileHash, result |
| `CONFLICT_DETECTED` | in-transaction alongside conflict rows | conflicts count, status |
| `CONFLICT_RESOLVED` | in-transaction with resolution | importId, conflictId, resolution, before/after (ACCEPT_SOURCE), result |
| `REPORT_VALIDATED` | `ReportWorkflowService.validateReport` | passed, overallStatus, checks, result |
| `REPORT_GENERATED` | after successful `doGenerate` persist | reportVersion, templateHash, generatedHash, reportFileId |
| `REPORT_ARCHIVED` | `ReportsService.update` when status → ARCHIVED | beforeStatus, afterStatus |

Reused imports emit only `IMPORT_REUSED` — never a second `IMPORT_EXECUTED` or
duplicate `CONFLICT_DETECTED`.

## API (§15)

- `GET /audit-logs` — ADMIN/PIC, paginated (`take` ≤ 200, `skip`), filters:
  `actorUserId, action, entityType, entityId, from, to`.
- `GET /audit-logs/:id` — ADMIN/PIC single record.
- No POST/PATCH/PUT/DELETE surface — append-only by construction (test 17).
