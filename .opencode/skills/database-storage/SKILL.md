---
name: database-storage
description: Use when touching R-MARS Prisma schema/queries, transactions, migrations, LocalFileStorage, atomic writes, object keys, evidence/permit files, storage reconciliation, or DB/filesystem consistency and cleanup behavior.
---

# Database & File Storage (R-MARS)

## Database

- PostgreSQL + Prisma 6 (`prisma/schema.prisma`, 364 lines, 19 models,
  4 enums, 10 migrations). Client generated into `node_modules/@prisma/client`.
- `PrismaService` (`src/prisma/prisma.service.ts`) extends `PrismaClient` and
  connects/disconnects with the Nest lifecycle. Inject it; do not create new
  clients inside services.
- Testing uses hand-written fakes for almost every spec. Only
  `test/integration-report-generation.spec.ts` uses a real database — and it
  currently leaves rows behind (audit F-13).
- Do not run migrations, seeds, `prisma db push`, or destructive SQL against
  `rmars_dev`. Schema changes require an explicit request and a migration.

### Key models

`Area`, `Report` (+ `status`, `reportVersion`, `periodStart/End`, `area`),
`ReportDevice` (snapshot of master device fields), `PreventiveScheduleEntry`,
`CallDurationEntry`, `DeviceManagementEntry`, `PreventiveInspectionEntry`,
`CorrectiveMaintenanceEntry`, `ReportScheduleLink`, `ReportEvidence`,
`PermitAttachment`, `ReportFile`, `Device`, `ImportLog`, `ConflictRecord`,
`AuditLog`, `User`.

Invariants:

- Master device data is snapshotted into `ReportDevice`; never overwrite
  historical reports from master edits.
- `ReportEvidence` is unique per `(reportDeviceId, evidenceType, slotIndex)`
  (migration `20261015154027_r01_evidence_slot_index`); slot 0/1 only.
- `reportVersion` increments per generation attempt; filenames embed it.
- Identifiers are stored as strings.

### Transactions

Only three exist and they are the reference patterns:

- `src/reports/reports.service.ts` — `$transaction([...])` for report creation +
  snapshot rows.
- `src/imports/device-import.service.ts` — interactive transaction for
  insert/update batches.
- `src/imports/conflict-resolution.service.ts` — interactive transaction for
  conflict resolution.

Use an interactive transaction when multiple rows must change atomically. Do not
wrap long-running work (DOCX generation, HTTP calls) in a transaction.

## File storage

`src/storage/file-storage.ts`:

```ts
interface FileStorage {
  save(relativePath: string, data: Buffer): Promise<string>;
  read(objectKey: string): Promise<Buffer>;
  exists(objectKey: string): Promise<boolean>;
  delete(objectKey: string): Promise<void>;
  resolvePath(objectKey: string): string;
}
```

- `LocalFileStorage` root: `@Inject('FILE_STORAGE_ROOT')` or
  `process.cwd()/generated`. Production: `FILE_STORAGE_ROOT=/app/generated`.
- `writeFileAtomic` writes a unique temp file in the target directory, fsyncs,
  then renames. Readers see the previous file or the complete new file.
- `assertInside` rejects traversal and absolute keys outside the root.
- Object-key convention: evidence/permit rows store **relative** keys;
  `report_files.objectKey` currently stores the absolute output path (audit
  F-17). Do not "normalize" existing rows; new behavior must keep downloads and
  reconciliation working for both forms.
- Several call sites construct `new LocalFileStorage(...)` directly instead of
  injecting it (`report-generator.service.ts`, `report-workflow.service.ts`).
  Prefer the injected provider in new code.

## Atomicity limits (state this honestly)

Filesystem writes and DB writes cannot be transactional together. Order matters:

1. Write/rename the file.
2. Then insert the metadata row.

A crash in between leaves an orphan file (recoverable); the reverse order leaves
a row pointing at a missing file. `StorageReconciliationService` detects both
(`ORPHAN_FILE`, `MISSING_FILE`, `OUT_OF_ROOT`, `TEMP_FILE`) and is **read-only**
(ADMIN-only `GET /storage/reconciliation`). Never add automatic deletion or
retention policies without explicit approval.

## Authorization for files

- Evidence: `GET /reports/:reportId/evidence/:evidenceId/file` — roles
  ADMIN/PIC/VIEWER, with a `reportId` scope check on the row.
- Report files: `GET /reports/:id/files/:fileId[/download|/pdf]` — ADMIN/PIC/VIEWER.
- Permit attachments: ADMIN/PIC (uploads) — follow `attachments.service.ts`.
- Never return absolute filesystem paths in responses; return relative
  identifiers and stream bytes.

## Upload validation

- Evidence: PNG/JPEG, ≤ 5 MB, magic-byte sniffing
  (`src/report-data/evidence.util.ts`).
- Permit: PDF/PNG/JPEG, ≤ 10 MB (`src/attachments/permit.util.ts`).
- Validation happens server-side in the service, not only in the DTO.
- Multer buffers are the current upload transport; write through
  `LocalFileStorage.save` (atomic), not `fs.writeFile` directly.

## Compensation and failure handling

- If a file write succeeds but the DB insert fails, delete the just-written file
  best-effort, or leave it to reconciliation — decide explicitly and comment.
- Missing bytes during generation are tolerated: evidence cells stay blank,
  permit is treated as absent. Do not throw for a missing optional file.
- Never swallow errors silently in new code; the generator's existing
  `catch {}` blocks are legacy tolerance for optional tables.

## Hard restrictions

- No cleanup, migration, seed, or deletion against the active database.
- No writes into `C:\R-MARS\generated` from tests; use `fs.mkdtemp`.
- No automatic file deletion endpoints.
- Preserve the existing storage security model (`assertInside`, role checks).
