# IMPLEMENTATION_STATUS_O — R-MARS (PLAN O Closure)

Date: 2026-10-05 | CSV-first. XLSX deferred (`XLSX_IMPORT_DEFERRED`).

## Delivered

- `src/imports/device-csv.ts` — pure parser/validator/conflict engine (csv-parse/sync,
  BOM/CRLF/quotes, raw vs normalized, schema gate, master-conflict detection).
- `src/imports/device-import.service.ts` — preview (read-only) + atomic `$transaction`
  commit + SHA256 idempotency + preview cache (importId, 30 min TTL).
- `src/imports/imports.controller.ts` — `POST /imports/devices/preview`,
  `POST /imports/devices[?importId]`, `GET /imports/:id/conflicts`; read RBAC kept
  ADMIN/PIC per PLAN N matrix; import ADMIN-only.
- `web/src/lib/api/imports.ts` — `previewDeviceImport/importDevices/getImports/getImport/getImportConflicts` via centralized upload helper.
- `web/src/app/imports/page.tsx` — Upload → Preview (file/hash/rows) → Validation
  (schema/rows/conflicts) → Review Conflicts → Import (blocked on schema failure) → Result.
- Tests: `test/import-devices.spec.ts` (23 cases incl. 22 required + file-security),
  `web/src/test/import-ui.test.tsx` (6 cases).
- Docs: 6 PLAN O references (this set).

## Snapshot Isolation (§17)

Import writes `Device` master only. `ReportDevice` snapshots untouched — covered by
backend test 18 (snapshot JSON identical before/after import).

## Known Limitations

- `XLSX_IMPORT_DEFERRED` — `.xlsx` rejected with explicit message.
- `updated` counter stays 0 — conflicting rows are skipped, never auto-overwritten.
- `AUDIT_ACTOR_METADATA_REQUIRED` (from PLAN N) still open — import logs lack actor userId.
- Preview cache is in-memory single-instance (same constraint as PLAN N rate limiter).
