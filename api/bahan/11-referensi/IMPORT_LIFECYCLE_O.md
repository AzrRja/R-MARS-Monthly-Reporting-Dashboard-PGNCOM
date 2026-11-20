# IMPORT_LIFECYCLE_O — R-MARS (PLAN O §2)

Date: 2026-10-05 | Source: `Rekapitulasi_Perangkat_Radio_POC.csv` (76 lines = header + 75 rows)

## Stage Machine

```
IMPORT_RECEIVED          (multipart file lands in memory via Multer)
    ↓ validateCsvUpload  (extension, MIME, size, filename, encoding, content)
FILE_VALIDATED
    ↓ parseDeviceCsv     (csv-parse/sync, BOM strip, CRLF/LF, quoted fields)
PARSED
    ↓ validateDeviceSchema (required/duplicate/unexpected columns)
SCHEMA_VALIDATED
    ↓ buildDeviceCsvPreview + detectMasterConflicts
CONFLICT_ANALYZED
    ↓ readyToImport = schema.passed && rows>0 && some valid
READY_TO_IMPORT          (preview cached 30 min under importId = fileHash[0:32])
    ↓ importDevices      (idempotency check → $transaction commit)
IMPORTED                 (ImportLog SUCCESS / SUCCESS_WITH_CONFLICTS)
```

Failure states (never persisted as ImportLog; returned as 400 with `code`):

- `FILE_REJECTED` — bad extension, unsafe filename, oversize (>10MB), empty, binary, non-UTF8.
- `PARSE_FAILED` — malformed CSV, ragged row (cell count mismatch).
- `SCHEMA_INVALID` — missing/duplicate columns, or zero valid rows.
- `IMPORT_FAILED` — transaction threw; full rollback, no partial state.

## Persistence Policy

Transient stages (RECEIVED → READY_TO_IMPORT) are NOT persisted. Only the terminal
commit writes `ImportLog` + `ConflictRecord` rows inside one Prisma `$transaction`.
The validated preview buffer is held in a server-side in-memory cache keyed by
`importId` (TTL 30 min), never on disk, never under a user-provided path.

## Endpoints

- `POST /imports/devices/preview` — read-only analysis, no DB writes.
- `POST /imports/devices[?importId=]` — atomic commit; accepts fresh file or cached preview.
- `GET /imports`, `GET /imports/:id`, `GET /imports/:id/conflicts` — history (ADMIN/PIC).
