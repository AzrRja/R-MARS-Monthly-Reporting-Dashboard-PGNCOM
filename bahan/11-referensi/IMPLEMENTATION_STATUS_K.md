# IMPLEMENTATION_STATUS_K — R-MARS (PLAN K — PRODUCTION REPORT WORKFLOW & API CONTRACT)

**SOURCE FILES WERE NOT MODIFIED (template hash unchanged) — PRISMA FULL DOMAIN STAYS NO-GO — NO DASHBOARD UI — NO PRODUCTION MIGRATION**

Generated: 2026-10-05 | Phase: PLAN K
Design input: `prisma/schema.prisma` (ReportStatus DRAFT/REVIEW/GENERATED/ARCHIVED, ReportVersion), `FINAL_DOMAIN_CONTRACT` (2.1–2.7 READY/BLOCKED), `FINAL_DATA_DICTIONARY`, `REPORT_DATA_CONTRACT` (2.1–2.7 RAW/CALCULATED), `DOCX_TEMPLATE_INVENTORY_J` (8 tables, 5 sectPr, 84 media, T5 16 cols), `DOCX_INJECTION_MAP_J` (T2–T7 safe targets), `DOCX_STRUCTURAL_VALIDATION_J` (24/24), `DOCX_VISUAL_VALIDATION_J` (PASS, Gotenberg 8), `IMPLEMENTATION_STATUS_G` (raw-only PASS), `IMPLEMENTATION_STATUS_J` (38/38), `AUDIT_H1_REPORT` (H.1 PASS 75/75, 13 LAMP snapshot), `F2_DECISION_GATE_REPORT` (7 CONFIRM F2.1 14 detail OK), `PRISMA_GO_GATE` (CONDITIONAL GO)

> `115` is `tcW w=115 type=pct` width. `Jawal`/`Compiring`/`SKU`/`alias_raw` preserved as `SOURCE_TEXT`. `report_devices` snapshot FK+copy (AGENTS §7). Human PIC signature **PENDING** — provisional.

## 1. Files Changed

| Path | Change |
|---|---|
| `src/reports/reports.module.ts` | Wired `ReportAssemblyModule` + `ReportGeneratorModule`, added `ReportValidationService` + `ReportWorkflowService` + `ReportWorkflowController` alongside existing `ReportsService`/`ReportsController` (no duplicate GET) |
| `prisma/schema.prisma` | **Unchanged** — `ReportStatus` stays `DRAFT/REVIEW/GENERATED/ARCHIVED` (transient `VALIDATING/GENERATING/READY/VALIDATION_FAILED/GENERATION_FAILED` remain API-only per lifecycle doc) |
| `src/app.module.ts` | Already imported `ReportsModule` in Plan J (no extra AppModule change needed beyond ReportsModule wiring) |

## 2. Files Created

| Path | Purpose |
|---|---|
| `src/reports/dto/report-workflow.dto.ts` | DTOs `ValidateReportResponseDto`, `GenerateReportResponseDto`, `ReportSummaryDto`, `ReportFileDto` (no Prisma entity exposure) |
| `src/reports/report-validation.service.ts` | `validateReport()` — wraps `ReportAssemblyService.assemble` + section 2.1–2.7 `READY/BLOCKED_WITH_RAW` handling (2.3 BLOCKED not fatal) |
| `src/reports/report-workflow.service.ts` | `validateReport`/`generateReport`/`listReports`/`getReport`/`getFiles`/`getFile` — idempotency (`reportVersion+templateHash+snapshotHash`), concurrency `Map<reportId,Promise>` → `409`, failure categorization, audit via `ReportFile` |
| `src/reports/report-workflow.controller.ts` | `POST /reports/:id/validate`, `POST /reports/:id/generate`, `GET /reports/:id/files`, `GET /reports/:id/files/:fileId` (no duplicate `GET /reports`/`GET /reports/:id`) |
| `bahan/11-referensi/REPORT_LIFECYCLE_K.md` | States, allowed/forbidden transitions, transient vs persisted, 2.3 BLOCKED rule |
| `bahan/11-referensi/GENERATION_IDEMPOTENCY_K.md` | `idempotencyKey = hash(reportVersion:templateHash:snapshotHash)`, reuse/versioning, `ReportVersion` semantics |
| `bahan/11-referensi/API_CONTRACT_K.md` | Endpoints, DTOs, status codes, validation/generation behavior, security boundary |
| `bahan/11-referensi/IMPLEMENTATION_STATUS_K.md` | This file |
| `test/report-workflow.spec.ts` | 16 tests for K (see §7) |

Existing Plan J artifacts reused: `src/report-generator/*` (8 services + 2 validators), `scripts/validate_generated_docx.js`, `generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx` (SHA256 `1bbd75d53a32`), `test/docx-fidelity.spec.ts` (18), `test/raw-only.spec.ts` (10), `test/report-assembly.spec.ts` (10).

## 3. Production-Oriented Workflow (Implemented)

```
User
 ↓
Report (POST /reports + POST /reports/:id/snapshot → report_devices 13 LAMP)
 ↓
Validation (POST /reports/:id/validate → ReportAssemblyService 20 checks, sections 2.1–2.7 READY/BLOCKED)
 ↓
Snapshot (report_devices FK+copy — already in PLAN H, reused here, immutable)
 ↓
Assembly (ReportDataContract — devices_snapshot + sections 2.1–2.7 + validation.passed)
 ↓
DOCX Generation (ReportGeneratorService.generateReportDocx — PizZip @xmldom XML-preserving, sections T2–T7, Periode label id-ID)
 ↓
Structural Validation (DocxStructureValidator 8 tables + DocxFidelityValidator 24 checks — tblGrid/gridSpan/vMerge/tcW/borders/shading, no 0000175, Jawal/Compiring/O/N)
 ↓
ReportFile (prisma.reportFile.create — reportId/fileType/templateVersion/objectKey/fileSize; only if post+fidelity PASS)
 ↓
Download (GET /reports/:id/files/:fileId → reportFiles[i].objectKey on dev filesystem; production will be s3://)
```

## 4. Report Lifecycle (from REPORT_LIFECYCLE_K)

Persisted: `DRAFT`, `REVIEW`, `GENERATED`, `ARCHIVED`. Transient: `VALIDATING`, `READY`, `GENERATING`, `VALIDATION_FAILED`, `GENERATION_FAILED` (`overallStatus`).

Allowed: `DRAFT→VALIDATING→READY→GENERATING→GENERATED→ARCHIVED`, `GENERATED→GENERATING` (regenerate with idempotency), `GENERATED→DRAFT` (re-snapshot + bump). Forbidden: `ARCHIVED→anything`, concurrent `GENERATING→GENERATING` (409), `*→GENERATED` without `ReportFile`.

`2.3 BLOCKED` (`raw STRING "-"/">"/"<"/"664"/P-1/quota`) does **not** block `READY`/`GENERATED` — `BLOCKED_WITH_RAW` warning preserved, generation only injects `Alias`.

## 5. API Contract (see API_CONTRACT_K)

| Endpoint | Method | Notes |
|---|---|---|
| `GET /reports` | `GET` | Reused from `ReportsController.findAll` / `ReportWorkflowService.listReports` (`?area=&status=`). No new duplicate added. |
| `GET /reports/:id` | `GET` | Reused `findOne` / `getReport` (includes `permitAttachments`, `reportFiles`) |
| `POST /reports/:id/validate` | `POST` | **New** — `ValidateReportResponseDto` with `passed`, `overallStatus`, `sections[2.1–2.7]` (`BLOCKED_WITH_RAW` for 2.3), `checks[20]`, `validatedAt` |
| `POST /reports/:id/generate` | `POST` | **New** — `GenerateReportResponseDto` (`reused`, `sourceHash e3d541…`, `generatedHash 1bbd75…`, `reportFile`, `validation`), idempotent, `409` if `GENERATING`, `400` categorized |
| `GET /reports/:id/files` | `GET` | **New** — `ReportFile[]` |
| `GET /reports/:id/files/:fileId` | `GET` | **New** — single `ReportFile`, compound `where:{id,reportId}` prevents traversal |
| Existing `POST /reports/:id/snapshot`, `GET /reports/:id/assembly`, `POST .../generate-docx` | as-is | Plan H/I/J — not duplicated |

All `templatePath` from `DocxTemplateService.TEMPLATE_PATH` server-side; `objectKey` never from body.

## 6. Idempotency & Versioning

`GENERATION_IDEMPOTENCY_K`: `hash(reportVersion:templateHash:snapshotHash)` — `snapshotHash` from sorted `subscribeNumberRaw` 13 LAMP (gap `0000175`), `templateHash` `e3d541a0f9…`. Reuse if `ReportFile.templateVersion===templateHash` and `fileName` contains `_v${reportVersion}` and `objectKey` exists (dev `fs.existsSync`). Version `reportVersion` mocked as `1` in tests; real bump is after successful `GENERATED` when `snapshotHash` or `templateHash` changes. Failed generations never bump, never create `ReportFile`.

## 7. ReportFile Lifecycle

`prisma/reportFile.create` after `postValid.passed && fidelity.passed`; fields `reportId/fileType/DOCX/fileName/objectKey/templateVersion/fileSize`. Stored `templateVersion` is `sourceHash` (template fingerprint), `generatedHash` is returned (file SHA256) but not stored as separate column (documented limitation — see `API_CONTRACT_K` §8). Future migration could add `generatedHash`/`validationStatus` columns if needed.

## 8. Security Boundary

- No auth in this codebase — documented `AUTH_REQUIRED_BEFORE_PRODUCTION` in `API_CONTRACT_K` §9; do not add fake auth.
- No `arbitrary template path`: `DocxTemplateService.TEMPLATE_PATH` constant.
- No `arbitrary file path download`: `getFile` requires both `reportId` and `fileId`.
- No shell execution via renderer args (PizZip/xmldom only; Gotenberg was Plan J visual, not Plan K server path).
- No `user-supplied command` via `generate`.

## 9. Tests & Validations

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **PASS** (no errors) |
| `npx jest --no-coverage` (was 38/38) | **54/54 PASS** — `raw-only.spec.ts` 10, `report-assembly.spec.ts` 10, `docx-fidelity.spec.ts` 18, `report-workflow.spec.ts` 16 (new) |
| `node scripts/validate_generated_docx.js` | **24/24 PASS** (8 tables, 5 sectPr, T5 16 cols, `gridSpan`/`vMerge`/`tblGrid`/`tcW`/`borders`/`BFBFBF`, no 0000175, Jawal/Compiring/O/N, hashes `e3d541…`/`1bbd75…`) |
| `npm ls prisma @prisma/client` | `prisma@6.19.3` / `@prisma/client@6.19.3` |
| `npx prisma validate` | `valid` (with `prisma.config.ts` `dotenv/config`) |

New `test/report-workflow.spec.ts` covers all 16 required cases: `get report`, `validate` (`2.1–2.7`, `2.3 BLOCKED_WITH_RAW`), `generation succeeds` (mocked), `ReportFile exists`, `GENERATED`, `generatedHash`, `idempotent reuse` (fs tmp file), `validation failure` not GENERATED, `structural failure` not GENERATED, `concurrent 409`, `template hash unchanged`, `0000175 never`, `snapshot used`, `snapshot isolation`.

Existing 38 tests remain PASS (no regression).

## 10. Database Migration

**None new in Plan K.** Safe subset migration remains `prisma/migrations/20261002093120_init_r_mars_raw_only_plan_g` (`reports`/`devices`/`report_devices`/`permit_attachments`/`import_logs`/`conflict_records`/`report_files`). No typed promotion (`device_managements`, `ComparisonOperator`, `@@unique` on `alias/subscribe/serial`) — `PRISMA FULL DOMAIN` stays **NO-GO**. No destructive `drop`.

## 11. Known Limitations

- Human PIC signature still **PENDING** (provisional 7 CONFIRM + 7 DEFER, `115` is `tcW` width) — `F2.1` normalized, not formal.
- `Report.reportVersion` bump on new snapshot is documented but **not auto-incremented** in current `ReportWorkflowService.doGenerate` (needs `snapshotHash` persistence + comparison; currently idempotency is `findMany + fs.existsSync` without `snapshotHash` column).
- `ReportFile` has no `generatedHash`/`validationStatus` column — returned in API, not persisted separately (documented in `API_CONTRACT_K` §8).
- `ReportFile.objectKey` is dev filesystem `C:\R-MARS\generated\…` — production `s3://` pending (per `REPORT_DATA_CONTRACT`).
- No auth/RBAC — `AUTH_REQUIRED_BEFORE_PRODUCTION`.
- In-memory `Map<reportId,Promise>` concurrency guard is per-process (no Redis).
- Full-domain typed promotion (`device_managements` parsed, `P-1`, `quota 1024 vs 1000`, `SKU/SKUD`) stays **BLOCKED** until PIC confirms B04–B06/B13b.
- Gotenberg `rmars-gotenberg:3000` still running from Plan J.13 — keep until Plan L; no UI.

## 12. Traceability

`FINAL_DOMAIN_CONTRACT` (2.1–2.7 READY/BLOCKED), `FINAL_DATA_DICTIONARY`, `REPORT_DATA_CONTRACT` (2.1–2.7), `FIELD_MAPPING_2.1-2.4`, `FORENSIC_REPORT` (8 tables, T5 16 cols, `w:sdt`/`w:checkBox 0`), `CHECKBOX_SPEC`, `CALCULATION_RULES` (all TBD), `CONFLICT_LOG` 75 vs 76, `AGENTS §5/§6/§7/§11/§15/§17/§24`, `PIC_SIGNOFF_QUESTIONNAIRE` 7 CONFIRM + 7 DEFER (F2.1 14 detail OK), `PRISMA_GO_GATE` (CONDITIONAL GO), `F2_DECISION_GATE_REPORT` (Conditional Pass), `DOCX_TEMPLATE_INVENTORY_J` (SHA256 `e3d541…`), `DOCX_INJECTION_MAP_J`, `DOCX_STRUCTURAL_VALIDATION_J` (24/24), `DOCX_VISUAL_VALIDATION_J` (PASS, 7/7), `AUDIT_H1_REPORT` (H.1 PASS 75/75, 13 LAMP), `REPORT_LIFECYCLE_K`, `GENERATION_IDEMPOTENCY_K`, `API_CONTRACT_K`.

## Verdict

**PASS** — Production workflow (`validate → snapshot → assemble → DOCX → structural validation → ReportFile → download`) is wired with lifecycle, idempotency (reuse), concurrency guard (409), security boundaries, and audit trail (`ImportLog`/`ConflictRecord`/`ReportFile`), without typed promotion or source tampering.
