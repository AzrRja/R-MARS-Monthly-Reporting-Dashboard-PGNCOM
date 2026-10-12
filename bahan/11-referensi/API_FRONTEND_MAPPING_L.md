# API_FRONTEND_MAPPING_L — R-MARS (PLAN L)

**SOURCE FILES WERE NOT MODIFIED (backend) — FRONTEND MAPS TO EXISTING ENDPOINTS**

Generated: 2026-10-05 | Phase: PLAN L
Backend: NestJS 11 `src/` (ReportsModule + ReportValidationService + ReportWorkflowService,DevicesModule,ImportsModule,AttachmentsModule,ReportFilesModule,ReportAssemblyModule,ReportGeneratorModule), Prisma 6.19.3 safe subset, `rmars-postgres:5435/rmars_dev`
Frontend: `web/src/lib/api/*` (`client.ts`, `types.ts`, `reports.ts`, `devices.ts`, `imports.ts`), `NEXT_PUBLIC_API_URL=http://localhost:3000`, `fetch` `cache: no-store`

## 1. Centralized API Client

| Module | File | Responsibilities |
|---|---|---|
| `lib/api/client.ts` | `apiFetch<T>(path)`, `apiDownload(path)`, `API_BASE` | `BASE = NEXT_PUBLIC_API_URL \|\| http://localhost:3000`, `url(path)`, `headers: Content-Type json`, `cache no-store`, `JSON parse`/`text fallback`, error `status + statusText + body.message`, `Blob` for download |
| `lib/api/types.ts` | `Report`, `ReportDevice`, `Device`, `ImportLog`, `ConflictRecord`, `ReportFile`, `PermitAttachment`, `ValidateReportResponse`, `GenerateReportResponse` | Mirrors NestJS response terminology (`reportId`, `passed`, `overallStatus`, `sections`, `checks`, `validatedAt`); `subscribeNumber` STRING `0000163`; no invented types |
| `lib/api/reports.ts` | `reportsApi` | 9 methods — see §2 |
| `lib/api/devices.ts` | `devicesApi` | `list`, `get`, `create` → `/devices` |
| `lib/api/imports.ts` | `importsApi`, `filesApi`, `attachmentsApi` | `importsApi.list` → `/imports`, `filesApi.listByReport` → `/reports/:id/files`, `attachmentsApi.listPermit` → `/attachments/permit?reportId=` |

No `fetch()` scattered in pages — all via these modules. No hardcoded `localhost` in components (only `NEXT_PUBLIC_API_URL`).

## 2. Endpoint Map (UI → endpoint → request/response → behavior)

| UI Screen | Endpoint | Method | Request | Response | UI Behavior |
|---|---|---|---|---|---|
| **Dashboard** `/dashboard` | `GET /reports` | GET | `?area=&status=` none (fetch all) | `Report[]` | Derive `total`, `draft`, `review`, `generated` counts → cards; `recent reports` table 5 latest `periodStart→periodEnd`, `Badge(status)`; Recent files: for each of 5 reports `GET /reports/:id/files` → aggregate 5 latest `ReportFile` sorted `createdAt desc` |
| **Dashboard** validation overview | none yet | — | — | — | Static text `Section 2.3 BLOCKED_WITH_RAW` (per-report validation on detail, not dashboard aggregate); no fake aggregate endpoint |
| **Reports** `/reports` | `GET /reports` | GET | `?area=&status=` from selects | `Report[]` | Filter locally on `area`/`status`; table `Period / Region / Area / Status / Version / Generated / Actions View/Generate`; empty `No reports match filter`; `Generate` hidden if `ARCHIVED` |
| **Reports** create | `POST /reports` | POST | `{region, area, periodStart, periodEnd, contractNumber, templateVersion}` | `Report` | `web/src/app/reports/new/page.tsx` form — 6 fields matching `CreateReportDto`; `region=REGION I`, `area=LAMPUNG`, `periodStart=2026-08-21`, `periodEnd=2026-09-20`, `contractNumber=061200.PK/HK.02/OMM/2024`, `templateVersion=e3d541…`; on success `router.push(/reports/${id})` |
| **Report Detail** header | `GET /reports/:id` | GET | `:id` | `Report & {reportDevices, reportFiles, permitAttachments}` | `LAMPUNG` + `periodLabel` `21 Agustus 2026 s.d. 20 September 2026`; `Badge(GENERATED)`; `Validate` / `Generate` buttons |
| **Report Detail** validation | `POST /reports/:id/validate` | POST | `:id` | `ValidateReportResponse {reportId, passed, overallStatus, sections[7], checks[20], validatedAt}` | `ValidateReportResponseDto` mapped 1:1; `sections` `2.1 READY_WITH_CAVEATS / 2.2 READY / 2.3 BLOCKED / 2.4 READY / 2.5 EMPTY / 2.6 REFERENCE / 2.7 READY` via `ValidationStatusBadge`; `blockers`/`warnings` expandable; no reload |
| **Report Detail** generate | `POST /reports/:id/generate` | POST | `:id` | `GenerateReportResponse {reportId, status, reused, reportFile, sourceHash, generatedHash, validation, reportVersion}` or `409` | `Generate` button: `disabled` while `generating`, prevents duplicate clicks (`if(generating) return`); `200/201` → `load()` refresh + `Download DOCX`; `409 GENERATION_IN_PROGRESS` → `Generation already in progress (409)`; `400 VALIDATION_FAILURE/TEMPLATE_FAILURE/STRUCTURAL_VALIDATION_FAILURE` → categorized `genError`; `500` → generic `setGenError`; no fake progress |
| **Report Detail** snapshot | `GET /reports/:id/assembly` | GET | `:id` | `ReportAssembly {devicesSnapshot: DeviceSnapshot[13], sections}` | Snapshot table 13 devices `Alias / Subscribe STRING / Serial / Radio` — visually labeled `SNAPSHOT DATA` (`report_devices` snapshot, not current `devices`); `0000163` with leading zero |
| **Report Detail** files | `GET /reports/:id/files` | GET | `:id` | `ReportFile[]` | `Generated File` card: `filename / version / size / created / hash 8` + `Download DOCX` → `apiDownload(/reports/${id}/files/${fileId})` → `Blob` → `a.download` |
| **Devices** `/devices` | `GET /devices` | GET | — | `Device[]` | Table `Alias / Subscribe Number STRING / Serial / GSM / IMEI 1 / IMEI 2 / Radio Type / Location`; `0000163` `font-mono`, never `163`; `aliasRaw` exact; note `0000175` absent, `SKU` raw |
| **Imports** `/imports` | `GET /imports` | GET | — | `ImportLog[]` with `conflictRecords` | Table `Source / Type / Status / Inserted / Skipped / Failed / Conflicts / Created` — example `Rekapitulasi_Perangkat_Radio_POC.csv DEVICES_CSV SUCCESS 75/0/0/0` |
| **Conflicts** `/conflicts` | `GET /imports` (aggregate) | GET | — | `ImportLog[]` flatMap `conflictRecords` | `Code / Field / Source Value / Status / Report / Created` + `Badge(UNRESOLVED/RESOLVED)`; informational read-only; B04/B05/B06/B13b/SKU/0000175 remain blocked (not resolvable) |
| **Generated Files** `/files` | `GET /reports` + `GET /reports/:id/files` per report | GET | — | `Report[]` then `ReportFile[]` | Aggregate 5 latest; table `Filename / Report / Version / Size / Created / Validation / Download` via `apiDownload(/reports/${reportId}/files/${fileId})` — scoped `reportId+fileId`, no filesystem path exposed |
| **Settings** `/settings` | none (env) | — | — | `NEXT_PUBLIC_API_URL` | Display `NEXT_PUBLIC_API_URL` from env, `AUTH_REQUIRED_BEFORE_PRODUCTION` banner |

## 3. Missing Backend Endpoints (documented, NOT invented)

| UI Need | Missing | Frontend Handling |
|---|---|---|
| Dashboard `Total Reports / Draft / Ready / Generated` aggregates | `GET /reports/stats` (counts by status) | **Computed locally** from `GET /reports` (no fake endpoint) — documented as backend enhancement candidate if reports >50 |
| Upload/import | `POST /imports/devices` multipart | Display `import history only`; note `MISSING_API: POST /imports/devices` on `/imports` empty state; do not fake upload UI |
| Aggregate validation overview | `GET /reports/validation-summary` | Per-report validation on `/reports/[id]` only |
| Delete `ReportFile` | `DELETE /reports/:id/files/:fileId` | No delete button unless backend adds safe deletion (not in Plan K) |
| Auth | `POST /auth/*`, `GET /me` | Badge `AUTH_REQUIRED_BEFORE_PRODUCTION` in Topbar + `settings`; no fake auth |

All missing are **documented, not invented** — UI does not call non-existent endpoints.

## 4. Error Handling (centralized)

`lib/api/client.ts` `apiFetch` throws `Error(status statusText: body.message)`; `apiDownload` throws `Error(status statusText)`. Pages catch as `error.message` → `role=alert` `text-red-600`. `POST /reports/:id/generate` maps `400` categorized (`VALIDATION_FAILURE` etc.) and `409` `GENERATION_IN_PROGRESS` → `retryAfter` hint; no raw stack exposed (backend already safe).

## 5. Download

`apiDownload(path) → Blob` → `URL.createObjectURL` → `a.download = fileName` → `a.click()` → `revokeObjectURL`. Path is `/reports/${reportId}/files/${fileId}` — backend enforces `where:{id:fileId, reportId}` compound ownership (no `objectKey` traversal).

## 6. Types Fidelity

Frontend `ValidateReportResponse` exactly matches backend:

```ts
{
  reportId: string;
  passed: boolean;
  overallStatus: string;
  sections: { section: string; status: string; blockers: string[]; warnings: string[] }[];
  checks: { id: string; status: string; message: string }[];
  validatedAt: string;
}
```

Terminology intact: `BLOCKED`, `BLOCKED_WITH_RAW`, `READY_WITH_CAVEATS`, `passed`, `overallStatus`. `ReportDevice.subscribeNumberRaw` stays `string`.

## Traceability

`FINAL_DOMAIN_CONTRACT` (2.1–2.7 READY/BLOCKED), `FINAL_DATA_DICTIONARY`, `REPORT_DATA_CONTRACT` (2.1–2.7), `DOCX_TEMPLATE_INVENTORY_J` (T5 16 cols), `PRISMA_GO_GATE` (CONDITIONAL GO), `F2.1` 14 detail OK, `AUDIT_H1_REPORT` (75/75).
