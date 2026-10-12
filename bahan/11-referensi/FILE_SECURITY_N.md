# FILE_SECURITY_N — R-MARS (PLAN N.6 / N.7 / N.8)

Date: 2026-10-05 | Phase: N.6, N.7, N.8

## N.6 Download Scoping (implemented, tested)

- `GET /reports/:id/files` and `GET /reports/:id/files/:fileId` handled by `ReportWorkflowService.getFiles/getFile`.
- `getFile(reportId, fileId)` calls `ensureReport(reportId)` then `findFirst({ where: { id: fileId, reportId } })`.
- No `req.query.path`, no `objectKey`/`filename`/`path` from client. Server resolves the stored `ReportFile` record first.
- Cross-report access (`r1` + `f2-of-r2`) throws `file not found`. Covered by security test 11.
- Arbitrary filesystem paths (`../../../etc/passwd`) never reach `readFile`. Covered by test 12.

## Metadata Validation (defense in depth)

- `CreatePermitAttachmentDto`: `fileName`/`objectKey` reject path separators, `..`, control chars; `mimeType` allowlist `application/pdf`, `image/jpeg`, `image/png`; `fileSize` max 10MB.
- `CreateReportFileDto`: same `fileName`/`objectKey` guards.
- Covered by test 13.

## N.7 Upload Rules (backend rules prepared)

- No multipart upload endpoint exists yet (`FileInterceptor`/Multer absent); metadata-only DTO flow is used.
- When a binary upload endpoint is added, it MUST enforce:
  - Allowed source types: CSV, XLSX only (extension + MIME + magic-byte sniff, never extension alone).
  - Size cap (recommend 10MB), sanitized filename (no traversal), content-structure validation via `import.engine.ts` header/row validators.
  - Reject executables/scripts/arbitrary ZIP/path-traversal names.
- Existing `import.engine.ts` already validates headers, STRING identifiers (`0000163` stays string), duplicates, GSM/IMEI formats, row errors with preview — reuse for upload commit gate.

## N.8 DOCX / Gotenberg

- Generation input is `reportId` only (`POST /reports/:id/generate`, `POST /reports/:id/generate-docx`, `ReportGeneratorService.generateReportDocx(reportId)`).
- Template path is server-controlled constant (`DocxTemplateService.TEMPLATE_PATH`); no `templatePath`/`command`/`shellCommand`/`rendererArgs` from client.
- No user-supplied shell execution. Gotenberg is not in the production generation path (local PizZip pipeline); `GOTENBERG_URL` is env-only for future/visual use — keep internal, never public.
