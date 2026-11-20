# API_CONTRACT_K — R-MARS (PLAN K)

**SOURCE FILES WERE NOT MODIFIED — PRISMA FULL DOMAIN STAYS NO-GO**

Generated: 2026-10-05 | Phase: PLAN K.4 (API Contract)
Design input: `REPORT_LIFECYCLE_K` (DRAFT/REVIEW/GENERATED transient READY/VALIDATING/GENERATING), `GENERATION_IDEMPOTENCY_K` (hash `reportVersion+templateHash+snapshotHash`), `prisma/schema.prisma` (`ReportStatus` DRAFT/REVIEW/GENERATED/ARCHIVED), `src/reports/*` (ReportsService, ReportValidationService, ReportWorkflowService), `src/report-assembly/*` (sections 2.1–2.7 READY/BLOCKED), `src/report-generator/*` (PizZip XML-preserving), `FINAL_DOMAIN_CONTRACT` (2.1–2.7), `DOCX_TEMPLATE_INVENTORY_J` (8 tables, 5 sectPr, 84 media)

> `115` is `tcW w=115 type=pct`. `Jawal`/`Compiring`/`SKU` preserved as `SOURCE_TEXT`. `115` not business value. No `0000175`.

## 1. Overview

`POST /reports`, `PATCH /reports/:id`, `DELETE /reports/:id`, `POST /reports/:id/snapshot`, `GET /reports/:id/assembly` existed before Plan K (from `ReportsService`/`ReportAssemblyModule`). Plan K **reuses** them and adds **`POST /reports/:id/validate`** and **`POST /reports/:id/generate`** plus **`GET /reports/:id/files*`**. No duplicate `GET /reports` / `GET /reports/:id` was added.

Base: `src/reports/reports.module.ts` now imports `ReportAssemblyModule` + `ReportGeneratorModule` and providers `ReportValidationService` + `ReportWorkflowService` alongside `ReportsService`.

## 2. Endpoints

### `GET /reports`

List reports. Reuses `ReportWorkflowService.listReports` (also reachable via `ReportsService.findAll`). Supports `?area=LAMPUNG&status=DRAFT`.

| Query | Type | Required | Example |
|---|---|---|---|
| `area` | `string` | NO | `LAMPUNG` |
| `status` | `string` | NO | `DRAFT` |

- **200** `Report[]` `{id, region, area, periodStart, periodEnd, contractNumber, templateVersion, reportVersion, status, generatedAt, createdAt, updatedAt}` ordered `createdAt desc`
- No pagination in Plan K (sufficient for 1 LAMPUNG report; add when >50 rows)

### `GET /reports/:id`

Return report metadata + current status. Reuses `ReportsService.findOne` / `ReportWorkflowService.getReport`.

- **200** `Report` with `permitAttachments`, `reportFiles` (not `reportDevices` unless `?include=snapshot`)
- **400** `{code: "VALIDATION_FAILURE", message: "report not found"}` if id not found (safe, no stack)

### `POST /reports/:id/validate` — **new in K**

Run `ReportValidationService.validateReport(reportId)` = `ReportAssemblyService.assemble` + section `2.1–2.7` mapping (preserves `FINAL_DOMAIN_CONTRACT` terminology).

**Request:** none (id from path; template path is server-side `DocxTemplateService.TEMPLATE_PATH`, not body)

**Response `200 ValidateReportResponseDto`:**

```json
{
  "reportId": "cmuum54hs00247k9s6xeq0nqr",
  "passed": true,
  "overallStatus": "READY",
  "sections": [
    {"section": "2.1", "status": "READY_WITH_CAVEATS", "blockers": ["B01 spacer…", "B02 Jawal…"], "warnings": []},
    {"section": "2.2", "status": "READY_WITH_CAVEATS", "blockers": ["B07 OMITTED…"], "warnings": []},
    {"section": "2.3", "status": "BLOCKED", "blockers": ["B03 Compiring…","B04 - raw STRING","B05 >/","B06 664/741","B12 P-1","B13b quota"], "warnings": ["Section is BLOCKED/raw-only — generation with caveats allowed","B04 - / … remain TBD","BLOCKED_WITH_RAW — DOCX generation allowed with caveats"]},
    {"section": "2.4", "status": "READY", "blockers": ["B08 O/N…","B09 BFBFBF…"], "warnings": []},
    {"section": "2.5", "status": "READY_WITH_CAVEATS", "blockers": ["status enum TBD"], "warnings": []},
    {"section": "2.6", "status": "READY", "blockers": [], "warnings": []},
    {"section": "2.7", "status": "READY_WITH_CAVEATS", "blockers": ["mandatory evidence rules TBD"], "warnings": []}
  ],
  "checks": [{"id": "area","status":"PASS","message":"area=LAMPUNG"}, … 20 checks],
  "validatedAt": "2026-10-05T...Z"
}
```

| Section | Status | Meaning (preserved from Plan I) |
|---|---|---|
| `2.1` | `READY_WITH_CAVEATS` | `2.1` rows injected, spacer preserved |
| `2.2` | `READY_WITH_CAVEATS` | Last Contact `OMITTED` (B07) |
| `2.3` | `BLOCKED` | `B04–B06/B12/B13b` raw `STRING` — **not fatal** |
| `2.4` | `READY` | `O→OK N→NOK`, `CHECKBOX_SPEC` `w:checkBox 0` |
| `2.5` | `READY_WITH_CAVEATS` | 10 empty placeholder rows |
| `2.6` | `READY` | `SharePoint REFERENCE` |
| `2.7` | `READY_WITH_CAVEATS` | Empty evidence refs |

**Important validation rule (K.3):** `2.3` being `BLOCKED`/raw-only **does not** make `passed=false`. `ReportValidationService` sets `criticalFailed = sections.some(s => s.status==='BLOCKED' && s.section!=='2.3')`. Only `2.3` `BLOCKED_WITH_RAW` yields `overallStatus:"READY"` with `warnings: ["BLOCKED_WITH_RAW …"]`. `passed:false` only if snapshot missing / period invalid / other critical section `BLOCKED`.

- **400** `VALIDATION_FAILURE` if `reportDevices` empty or period invalid

### `POST /reports/:id/generate` — **new in K** — privileged

Runs `ReportWorkflowService.generateReport(reportId)`:

```
load report → check lifecycle (ARCHIVED→400) → validate (assembly passed:true required; 2.3 BLOCKED is OK) → assemble → load template SHA256 e3d541… → generate DOCX (PizZip @xmldom) → structural 24/24 + fidelity → SHA256 → persist ReportFile → mark GENERATED
```

- **Request:** none. `templatePath` from `DocxTemplateService.TEMPLATE_PATH` (server-side, not body) — prevents `arbitrary template path` / `filesystem traversal` / `shell injection`.
- **`200` on success `GenerateReportResponseDto`:**

```json
{
  "reportId": "cmuum54hs...",
  "status": "GENERATED",
  "reused": false,
  "reportFile": {"id":"cmuuoa...","fileName":"R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx","objectKey":"C:\\R-MARS\\generated\\R-MARS_..._v1.docx","fileType":"DOCX","templateVersion":"e3d541a0f9eae3394c738c70e48a54c934760c93f1b757ded1eebcf58c9b187b","fileSize":9753317,"createdAt":"2026-10-05T...Z"},
  "sourceHash": "e3d541a0f9eae3394c738c70e48a54c934760c93f1b757ded1eebcf58c9b187b",
  "generatedHash": "1bbd75d53a32d3ef8427eb6805f3600637dcc6eca5b83046530732d6e4fa6c07",
  "validation": {"pre": {"passed":true,"checks":[...]}, "post": {"passed":true,"checks":[...]}, "fidelity": {"passed":true,"checks":[...]}},
  "reportVersion": 1
}
```

- **`200` on idempotent reuse:** same shape with `reused:true`, `generatedHash:null`, existing `reportFile` (no duplicate file, version not bumped)
- **`400` VALIDATION_FAILURE** if `validateReport` `passed:false` (includes `validation` in body, no stack)
- **`400` TEMPLATE_FAILURE** if `word/document.xml` missing or pre-validation `tblCount 8` etc. fails
- **`400` STRUCTURAL_VALIDATION_FAILURE** if `post+fidelity` fails — `ReportFile` **not** persisted, `Report.status` **not** `GENERATED`, version **not** incremented
- **`400` GENERATION_FAILURE** for any other exception
- **`409` GENERATION_IN_PROGRESS** if `Map<reportId,Promise>` guard finds in-flight: `{"code":"GENERATION_IN_PROGRESS","message":"Report generation already in progress","retryAfter":2}` (concurrency §10)

All error responses are `{code, message, ...}` safe, no raw stack. Logs may contain stack.

### `GET /reports/:id/files` — **new in K**

Return `ReportFile[]` for report (`orderBy createdAt desc`). Uses `ReportWorkflowService.getFiles` → `prisma.reportFile.findMany({where:{reportId}})`.

- **200** `ReportFile[]` `{id, reportId, fileType, fileName, objectKey, templateVersion, fileSize, createdAt}`
- **400** if report not found

### `GET /reports/:id/files/:fileId` — **new in K**

Return single `ReportFile` metadata. `ReportWorkflowService.getFile` enforces `where:{id:fileId, reportId}` — prevents `arbitrary fileId traversal`.

- **200** `ReportFile`
- **400** `file not found`

Download itself (stream) is **not** in Plan K scope; `objectKey` is filesystem path on dev (`generated/...`). Production will serve via object-storage signed URL (pending). Current `ReportFilesController` `create`/`findByReport` (dev helper) remains, but `GET /reports/:id/files/:fileId` is the production contract. **No** `arbitrary filesystem path` is exposed — `fileId` is looked up, then `objectKey` is server-side.

## 3. Generation Workflow (§5)

See `GENERATION_IDEMPOTENCY_K.md` for `idempotencyKey = hash(reportId:reportVersion:templateHash:snapshotHash)`, `reportVersion` semantics (`1` → `1` reused, `2` on new snapshot/template), `snapshotHash` from sorted `subscribeNumberRaw` 13 LAMP.

`ReportWorkflowService.doGenerate` does **not** yet increment `reportVersion` on new generation (current `ReportGeneratorService` writes `_v${report.reportVersion}` without bump). This is documented as **known limitation** in `IMPLEMENTATION_STATUS_K.md` §7 and will be completed when `reportVersion` bump logic is added alongside `snapshotHash` persistence. Idempotency reuse already works via `findMany` + `fs.existsSync(candidate.objectKey)`.

## 4. Audit Trail (§12)

Reuses `ImportLog`/`ConflictRecord`/`ReportFile` (no generic `AuditLog` table). Generation leaves:

- `reportId`, `reportVersion` (`Report.reportVersion`), `templateHash` (`ReportFile.templateVersion` = `e3d541…`), `generatedHash` (response `generatedHash`, file SHA256 `1bbd75…`), `generation timestamp` (`Report.generatedAt` + `ReportFile.createdAt`), `validation result` (`ReportAssemblyService.checks` 20 checks + `DocxStructureValidator` 24 + `DocxFidelityValidator`).

If schema cannot store `generatedHash` / `validationStatus` separately, it is returned in response and `ReportFile.templateVersion` + `fileSize` is the persisted minimum; see `IMPLEMENTATION_STATUS_K` §8.

## 5. Security Boundary (§9)

- **Auth:** No auth implemented in this codebase yet. Documented `AUTH_REQUIRED_BEFORE_PRODUCTION` — do not add fake auth in Plan K. Generation is privileged; production must add guard (JWT/RBAC).
- **Filesystem:** Template path from `DocxTemplateService.TEMPLATE_PATH` (server config), not body. `ReportFile.objectKey` is never taken from request.
- **Traversal:** `getFile` uses `where:{id:fileId, reportId}` compound check.
- **Command execution:** No user-supplied shell args to `pizzip`/`xmldom`/`Gotenberg`; `curl` not called server-side.

## 6. Status Codes Summary

| Code | When |
|---|---|
| `200` | `GET` success, `POST validate` success, `POST generate` success or reuse |
| `400` | `VALIDATION_FAILURE`, `TEMPLATE_FAILURE`, `GENERATION_FAILURE`, `STRUCTURAL_VALIDATION_FAILURE`, `file not found`, `report not found`, `archived` |
| `409` | `GENERATION_IN_PROGRESS` |
| `404` | Only if Nest `NotFound` (not used; Plan K uses `400` with code for workflow) |

## Traceability

`FINAL_DOMAIN_CONTRACT` (2.1–2.7), `FINAL_DATA_DICTIONARY`, `REPORT_DATA_CONTRACT` (2.1–2.7), `DOCX_TEMPLATE_INVENTORY_J` (8 tables, T5 16 cols), `DOCX_INJECTION_MAP_J`, `DOCX_STRUCTURAL_VALIDATION_J` (24), `DOCX_VISUAL_VALIDATION_J` (PASS), `AUDIT_H1_REPORT` (75/75, 13 LAMP), `AGENTS §5/§7/§11/§15/§17/§24`, `F2.1` 14 detail OK, `PRISMA_GO_GATE` CONDITIONAL GO.
