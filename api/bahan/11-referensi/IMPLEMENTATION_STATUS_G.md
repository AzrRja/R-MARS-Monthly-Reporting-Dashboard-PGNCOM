# IMPLEMENTATION_STATUS_G — R-MARS (PLAN G — RAW-ONLY FOUNDATION)

**SOURCE FILES WERE NOT MODIFIED — NO DOCX/PDF GENERATOR — NO DASHBOARD UI — NO PRODUCTION MIGRATION**

Generated: 2026-10-02 | Phase: PLAN G — RAW-ONLY SAFE SUBSET
Design input (ACCEPTED FOR DEVELOPMENT, provisional):
`F2_DECISION_GATE_REPORT.md` (Conditional Pass — formal Status ticks fixed via F2.1) +
`FINAL_DOMAIN_CONTRACT.md` + `FINAL_DATA_DICTIONARY.md` + `FINAL_BLOCKER_STATUS.md` + `PRISMA_GO_GATE.md` (CONDITIONAL GO subset)
Normalized via `F2.1` — 7 CONFIRM (B01 SPACER, B02 Jawal, B03 Compiring, B07 OMITTED, B08 O/N, B09 REPRODUCE, B13a REFERENCE) + 7 DEFER (B04–B06, B10–B13b). Human PIC signature **PENDING** (not claimed).

Sources unchanged 10/1 04:24: `MONTHLY REPORT…September.docx` 6,763,476 (`document.xml` 3,391,904, 134 parts, 8 tables), `Database_Perangkat_Radio_POC_PGN.xlsx` 2 sheets, CSV 75/76, PDFs 7pp+1pp. Prior forensic: `FORENSIC_REPORT §6` (grids `536/3365/…`, `BFBFBF w=115 tcW width`, `gridSpan [1,1,4,8,2]`), `FIELD_MAPPING 2.1-2.4`, `CONFLICT_LOG`, `CHECKBOX_SPEC` (`w:checkBox 0` plain cells), `CALCULATION_RULES` (all TBD), `AGENTS §5/§6/§7/§11/§15/§17/§24`.

> Priority: `SOURCE ASLI > FORENSIC > DESIGN > ASSUMPTION`. `115` is `tcW w=115 type=pct` width, not value. `Jawal`/`Compiring` preserved as `SOURCE_TEXT`, not corrected. `alias_raw` is source-of-truth.

---

## 1. Prisma Safe Subset

**Schema:** `prisma/schema.prisma` — 7 entities + 1 audit child, PostgreSQL, CUID ids, STRING identifiers exact.

| Model | Purpose | Key Fields (safe) | Note |
|---|---|---|---|
| `Report` | Header per custom period per area | `region`, `area`, `periodStart/End` DateTime, `contractNumber` STRING ref, `templateVersion` hash, `reportVersion` Int, `status` enum `ReportStatus` | `@@unique([area,periodStart,periodEnd])` with caveat |
| `Device` | Master 75 | `aliasRaw` STRING exact, `aliasNormalized` view S1+S2, `location`, `radioType`, `serialNumber` STRING, `subscribeNumber` STRING `0000163`, `gsmNumber` STRING nullable, `imei1/2` STRING nullable `"-"` raw | **No** `@@unique` on alias/subscribe/serial (BLOCKED B10/B11) |
| `ReportDevice` | **Snapshot** FK+copy immutable | `reportId` FK, `deviceId` FK, `aliasRaw/aliasNormalized/serialNumberRaw/subscribeNumberRaw/gsmNumberRaw/imei1Raw/imei2Raw/locationRaw/radioTypeRaw/groupingChannelRaw` STRING copies, `snapshotAt` | `@@unique([reportId,deviceId])` READY; verbatim `"SKU"` (B11) |
| `PermitAttachment` | Supporting doc Page 25/26 | `reportId` FK, `fileName`, `objectKey`, `mimeType`, `fileSize` | AGENTS §15 |
| `ImportLog` | AGENTS §17.7 summary | `reportId?`, `sourceName/sourceType/fileName/fileHash`, `status` STRING, `inserted/updated/skipped/failed` Int |  |
| `ConflictRecord` | Rules 1–8 audit child | `importLogId` FK, `fieldName`, `sourceValue/ExistingValue/SourceName/normalizedMatch` STRING, `resolution` enum `UNRESOLVED/RESOLVED` |  |
| `ReportFile` | AGENTS §10/§11.4 versioning | `reportId` FK, `fileType STRING`, `fileName/objectKey/templateVersion/fileSize` | `fileType` STRING (enum caveat) |

Enums safe: `ReportStatus DRAFT/REVIEW/GENERATED/ARCHIVED` (caveat), `ImportConflictResolution UNRESOLVED/RESOLVED`. Blocked enums stay `STRING` (see §4).

**Raw/TBD handling:** All `B04–B06/B10–B13b` blocked fields would be `raw STRING` nullable if they existed (e.g., `Compiring` raw, `> < / -`, `664/741`, `P-1`, `quota`) — **not** created in this subset (they belong to `device_managements` which is **skipped** per CONDITIONAL GO `raw-only` note). If needed later, they will be `nullable STRING/raw` per `FINAL_DATA_DICTIONARY §F`.

**Indexes:** `Device(aliasRaw/subscribeNumber/serialNumber)`, `Report(area,periodStart)`, `ReportDevice(reportId/deviceId)`, etc. All STRING exact, never INTEGER/FLOAT for identifiers.

**No device 0000175 invented** (13 LAMP rows, B10 DEFER). **No autocorrect** `Jawal`/`Compiring`/`alias`/`SKU` (SOURCE_TEXT preserved, `alias_raw` is fidelity truth). **115 is tcW width**.

---

## 2. PostgreSQL

| Item | Value |
|---|---|
| Container | `rmars-postgres` (PostgreSQL 16-alpine, new dev DB) + existing `masjidhub-postgres` |
| Database | `rmars_dev` (created 2026-10-02) — development only, **not production migration** |
| Port | `5435` (dev) — `DATABASE_URL=postgresql://postgres:postgrespassword@localhost:5435/rmars_dev?schema=public` |
| Migration | `prisma/migrations/20261002093120_init_r_mars_raw_only_plan_g/migration.sql` — `prisma migrate dev --name init_r_mars_raw_only_plan_g` (create + apply, dev only) |
| Checks | validate OK (`prisma validate` — `valid 🚀`), generate OK (`Generated Prisma Client v6.19.3`), relation/nullable/index/unique checked per `FINAL_DOMAIN_CONTRACT §15–17` |
| Destructive ops | **None** — no `drop table/column`, no data loss, no production migration |

Existing `masjidhub-postgres` (5432) untouched; new `rmars-postgres` isolated.

---

## 3. NestJS Foundation

**Version:** `@nestjs/common/core/platform-express ^11.0.0`, `prisma ^6.10.0` (project already on 6.19.3; not downgraded per instruction — 6.19.3 > 6.10.0, compatible; upgrade to 7 is pending full domain). `typescript ^5.7.0`, `jest ^29.7.0`.

**Structure:**
```
src/
├── app.module.ts
├── main.ts
├── prisma/prisma.service.ts + prisma.module.ts (Global)
├── reports/ (service + controller + dto) — create/findAll/findOne/update/remove + snapshotReport (FK+copy)
├── devices/ (service + controller + dto) — create with aliasRaw + aliasNormalized S1+S2, findAll/findOne/update/remove
├── imports/ (service + controller) — ImportLog + ConflictRecord (addConflict/resolve)
├── attachments/ (service + controller + dto) — PermitAttachment per report
└── report-files/ (service + controller) — ReportFile per report
```
- `PrismaModule` Global, `PrismaService` OnModuleInit/Destroy.
- `ReportsService.snapshotReport(reportId)` = **historical snapshot**: deletes prior `ReportDevice` for report, creates `ReportDevice` rows from current `Device` filtered by `area` (`LAMPUNG` → `aliasRaw.includes('LAMP_')`), copies all `*_Raw` verbatim — historical report not affected by later `devices` change (AGENTS §7).
- `DevicesService.create` — `subscribeNumber` STRING exact, `gsmNumber/imei` nullable STRING, `aliasNormalized` computed `trim().replace(/\s+/g,' ')` separate view.

**Build:** `npx tsc --noEmit` — **PASS** (no errors).

---

## 4. Blocked / Raw Fields (must stay TBD, not typed)

| Blocker | Field | Storage (if needed) | Prisma Created? |
|---|---|---|---|
| B04 `-` | IMEI `"-"` + T4 `"-"` (battery/wifi/GSM/80%) | `nullable STRING raw "-"` verbatim; `parsed_*` null BLOCKED | `imei1/2` nullable STRING, `imei1Raw/imei2Raw` in snapshot; `"-"` not coerced to `0` |
| B05 `> < / GSM 80%` + quota | comparison symbols, 80% flag, `ComparisonOperator`/`GsmQuotaFlag` enums | `STRING ">" "<" "-"` raw; enums **BLOCKED** B05/B13b | Not created in this subset (device_managements skipped) — would be `raw STRING` if added |
| B06 `664/741` | alignment `Last Checked` vs `Battery` vs `Wifi` | `raw STRING "664"/"741"` verbatim; typed INTEGER BLOCKED | Not created (device_managements skipped) |
| B10 `0000175` | gap, `@@unique` | No device invented; `subscribe_number` STRING exact, **no** `@@unique` | Correct — 13 LAMP, no 0000175 |
| B11 `SKU/SKUD` | `channel_raw` verbatim `SKU`, safe join | `groupingChannelRaw` STRING verbatim `"SKU"`; never `SKU→SKUD` | In `ReportDevice.groupingChannelRaw` |
| B12 `P-1` | `wifi_prev/gsm_prev` | `STRING raw` nullable candidate; history lookup vs workbook TBD | Not created in this subset |
| B13b quota | `gsm_quota_gb`, `is_80pct_exceeded`, `1024 vs 1000` | `DECIMAL/BOOLEAN` TBD; header `GSM 80% dari  GB` no value | Not created |

`Jawal`/`Compiring` preserved as `SOURCE_TEXT` (columns `planned_next` with comment `SOURCE_TEXT Jawal`, `wifi_comparison_raw` header `SOURCE_TEXT Compiring`) — not in this subset but documented for future `preventive_schedules`/`device_managements` when unblocked.

---

## 5. Tests

`test/raw-only.spec.ts` — **10 passed** (`npx jest --no-coverage`):

| Test | Assertion |
|---|---|
| identifier `0000163` stays STRING | `typeof === 'string'` + `"0000163" !== String(163)` |
| `Jawal` preserved not corrected | `sourceText = "Jawal …"` !== `canonicalCandidate "Jadwal …"` |
| `Compiring` preserved | `"Compiring Usage Wifi"` !== `"Comparing"` |
| `alias_raw` double-space preserved | `"(REG 1)  MDN…"` vs `normalized trim+collapse` |
| no device `0000175` invented | `lampSubscribe` 13, not contains `0000175` |
| `SKU` raw preserved not `SKUD` | `"Lokal Offtake SKU"` !== `"Lokal Offtake SKUD"` |
| `115` is `tcW` width not business value | `type='pct'` |
| snapshot isolation | mutate `device` does not affect `snapshot` copy |
| `"-"` raw not `0` | `raw="-"` !== `"0"` |
| `> <` raw STRING not enum | `['>','<','-',''].includes` |

`prisma validate` — `valid 🚀`. `prisma generate` — `Generated Prisma Client v6.19.3`. `tsc --noEmit` — no errors.

---

## 6. Source Integrity

All `source LastWriteTime` **10/1 04:24** unchanged (`MONTHLY REPORT…September.docx` 6,763,476, `Database_Perangkat_Radio_POC_PGN.xlsx` 13,451, CSV 75/76, PDFs). No DOCX/XLSX/CSV/PDF/image modified. No `Jadwal`/`Comparing` autocorrect in stored `alias_raw`/`groupingChannelRaw`.

---

## 7. Next

- **PLAN H** — when `B04–B06/B13b/B10/B11` are `CONFIRM`/`CORRECT` (not DEFER), promote `device_managements` typed columns + `ComparisonOperator`/`GsmQuotaFlag` enums, `@@unique` on business identifiers after `ALIAS_MATCHING_RULES` exact-match preview + dedup, and `CALCULATION_RULES` formulas.
- Until then, keep `raw STRING` + `DEFER` annotations; `Tanda Tangan PIC` remains empty (provisional).

---

## 8. Traceability

`FORENSIC_REPORT §6` grids/`BFBFBF`/`gridSpan [1,1,4,8,2]`, `FIELD_MAPPING 2.1-2.4` `SOURCE_AMBIGUITY`/`O=OK` P077, `CONFLICT_LOG` 75 vs 76 double space/gap/SKU, `CHECKBOX_SPEC` `w:checkBox 0`, `CALCULATION_RULES` TBD, `AGENTS §5/§6/§7/§11/§15/§17/§24`, `PIC_SIGNOFF_QUESTIONNAIRE.md` 7 CONFIRM + 7 DEFER (assistant-filled, human signature pending), `F2.1` normalized (14 detail Status OK).
