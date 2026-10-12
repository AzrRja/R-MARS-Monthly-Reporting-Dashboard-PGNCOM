# UAT_REPORT_GENERATION_R — Assembly → Validation → Generation (PLAN R §20–§22, §28, N–P)

Date: 2026-10-06 | Report `cmuum54hs00247k9s6xeq0nqr` (LAMPUNG, 2026-08-21..2026-09-20).

- N (assembly): 200. Sections 2.1–2.7 per contract: 2.1 13 LAMP rows + spacer +
  Jawal; 2.2 Last Contact omitted; 2.3 raw/TBD preserved; 2.4 16 cols O/N;
  2.5 placeholder; 2.6 SharePoint reference; 2.7 evidence structure.
- O (validation): 201, `passed:true`, `overallStatus:READY`, 2.3 BLOCKED_WITH_RAW
  non-fatal (21 checks, incl. `snapshotGap`, `Jawal`, `Compiring`, `tbdFieldsRaw`).
  No snapshot mutation. Audit `REPORT_VALIDATED`.
- P (generation): 201 `reused:true` — existing artifact matched
  (templateHash `e3d541…`, `_v1`, file exists), no duplicate generation, no
  version bump. Audit `REPORT_GENERATED` (reuse path now audited).
- R28 (idempotency): second generate 201, same file. No duplicate ReportFile.
