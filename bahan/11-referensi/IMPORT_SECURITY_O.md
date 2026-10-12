# IMPORT_SECURITY_O — R-MARS (PLAN O §3 + §18)

Date: 2026-10-05

## Upload Gate (`validateCsvUpload` + Multer)

- Extension: `.csv` only (regex on raw original name; `XLSX_IMPORT_DEFERRED`).
- MIME: checked where available; content inspected regardless (extension never trusted alone).
- Size: 10MB cap enforced twice (Multer `limits.fileSize` + validator on `size`/`buffer.length`).
- Filename: rejects `..`, `/`, `\`, `< > : " | ? *`, control chars — before basename extraction.
- Encoding/content: empty → reject; NUL bytes → reject (binary/executable); non-UTF8 → reject.
- Storage: `memoryStorage` only — server-controlled buffers, never user filename as path, no disk writes.
- Parser: `csv-parse/sync` (robust quoting/CRLF/BOM), ragged rows → `PARSE_FAILED`.

## RBAC (§18)

| Endpoint | ADMIN | PIC | VIEWER |
|---|---|:---:|:---:|
| `POST /imports/devices/preview` | YES | NO | NO |
| `POST /imports/devices` | YES | NO | NO |
| `GET /imports`, `GET /imports/:id`, `GET /imports/:id/conflicts` | YES | YES | NO (per PLAN N matrix) |

All behind `JwtAuthGuard + RolesGuard`. Anonymous → 401, wrong role → 403.
Frontend hides upload UI for non-ADMIN; Import button hidden unless schema passes.

## Transaction Safety (§15)

Validate-all-first, then single Prisma `$transaction`: create `ImportLog`
(`IMPORTING`) → insert valid rows → write conflict records → update log
(`SUCCESS` / `SUCCESS_WITH_CONFLICTS`). Any throw → full rollback, no
`ImportLog` row, `IMPORT_FAILED` 400. No silent partial imports.
