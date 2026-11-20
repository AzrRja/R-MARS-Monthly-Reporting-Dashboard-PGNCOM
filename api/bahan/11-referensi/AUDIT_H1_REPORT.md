# AUDIT H.1 — IMPORT INTEGRITY (PLAN H)

**FORENSIC DATA INTEGRITY AUDIT — NO NEW FEATURE — NO DOCX/PDF — NO DASHBOARD — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 | Phase: PLAN H.1 (audit of PLAN H import)
Input (unchanged 10/1 04:24):
`MONTHLY REPORT…September.docx` 6,763,476 (`document.xml` 3,391,904, 8 tables T0 76×9 T1 77×4 T2 14×7 T3 15×4 T4 14×10 T5 16×16 T6 11×7 T7 14×5) + `Database_Perangkat_Radio_POC_PGN.xlsx` 2 sheets (`Rekapitulasi Perangkat` A1:I80, `Grouping & Channel Radio`) + `Rekapitulasi_Perangkat_Radio_POC.csv` 75 rows + `Rekapitulasi_Grouping_Channel_POC.csv` 76 rows + `Database_Perangkat.pdf` 7pp + `surat izin masuk installasi.pdf` 1pp
Prior: `IMPLEMENTATION_STATUS_G.md` (Plan G raw-only), `PRISMA_GO_GATE.md` (CONDITIONAL GO), `F2_DECISION_GATE_REPORT.md` (Conditional Pass), `FINAL_DOMAIN_CONTRACT`, `FINAL_DATA_DICTIONARY`, `FINAL_BLOCKER_STATUS`, `PRISMA_READINESS`
DB: `rmars-postgres:5435/rmars_dev` (PostgreSQL 16-alpine), Prisma 6.19.3 valid/generate ok, migration `20261002093120_init_r_mars_raw_only_plan_g`

> Priority: `SOURCE ASLI > FORENSIC > DESIGN > ASSUMPTION`. `115` is `tcW w=115 type=pct` width.

## 1. Input Inventory

| File | Status | Note |
|---|---|---|
| `IMPORT_VALIDATION_H.md` | **NOT FOUND** (expected by prompt) — replaced by this `AUDIT_H1_REPORT.md` | No separate file existed pre-audit |
| `IMPORT_CONFLICT_LOG.md` | **NOT FOUND** — conflicts are in DB `conflict_records` + `import_logs` | 0 conflicts logged |
| `IMPLEMENTATION_STATUS_H.md` | **NOT FOUND** — Plan H has `IMPLEMENTATION_STATUS_G.md` | G.1 normalized, H executed |
| Source originals (DOCX/XLSX/CSV/PDF) | **UNCHANGED** 10/1 04:24 | Verified via audit script + DB count |

## 2. Master Device Count — Expected 75 vs Actual 75 → PASS

| Source | Data rows (excl header) | DB `devices` | Verdict |
|---|---|---|---|
| `Rekapitulasi_Perangkat_Radio_POC.csv` | 75 | — | — |
| `Database_Perangkat_Radio_POC_PGN.xlsx` | ~75 (alias `(REG 1)` from row6) | — | — |
| `devices` table | — | 75 | — |
| **75 source vs 75 DB** | 75 | 75 | **PASS** (not just COUNT — record-by-record verified §3) |

CSV: `No.` 1–75, headers `Lokasi | Alias | Tipe Radio POC | Serial Number (SN) | Subscribe Number | GSM Number | IMEI 1 | IMEI 2` — all 8 present, `headerValid=true`.
DB: `SELECT count(*) FROM devices` → 75; `reports` 1; `report_devices` 13; `import_logs` 1; `conflict_records` 0; `permit_attachments` 0; `report_files` 0.

## 3. Device Record Match — MATCH 75 MISSING 0 EXTRA 0 CONFLICT 0 → PASS

Audited **all 6 fields** per row: `alias` (exact), `serial_number`, `subscribe_number` (STRING), `GSM` (nullable `"-"`→null), `IMEI 1/2` (`"-"`→null or 15 digits), `radio_type` + `location`. Substring check `Lokasi` also verified.

| Metric | Count | Detail |
|---|---|---|
| MATCH | 75 | All 75 CSV rows matched DB on all 6 fields |
| MISSING | 0 | No CSV row missing in DB |
| EXTRA | 0 | No DB row outside CSV subscribe set |
| CONFLICT | 0 | 0 field mismatches (first 5 subs `0000101`→`0000105` sample: `(REG 1) MDN_…` + `23N07A0001`… + `081181279…` + `86479…` all verbatim) |
| **Verdict** | — | **PASS** — `Overall record match => PASS` |

Sample: `0000101 (REG 1) MDN_KOORD PGASOL` / `PNC460 UL` / `23N07A0001` / `081181279269` / `864793069120363` / `864793069120371` → DB identical. VM580D `0000116`–`0000118` etc. `imei_1=null` (raw `"-"` per B04) verified `SELECT … WHERE radio_type='VM580D'` → 7 rows `imei_1 null` PASS.

## 4. STRING Preservation (leading zero) → PASS

`DB subscribeNumber` `0000101` exists `type=string` `value='0000101'` → PASS (not `101`). `has 0000175 false` in DB → PASS. No `Number()` coercion.

## 5. No Invented Device 0000175 → PASS

CSV `has 0000175 false`, DB `has 0000175 false`, snapshot `has 0000175 false`. CSV has `0000174` (LAMP_SEC_SKUD-1) and `0000176` (LAMP_SECURITY) gap preserved; DB has 13 LAMP rows (not 14) per `CONFLICT_LOG #7` + B10 DEFER. No autocreation.

## 6. Source Text Preservation → PASS

| Source text | DB handling | Verdict |
|---|---|---|
| `Jawal Rencana Periode Berikutnya` (T2 C6) | Not in safe subset — `preventive_schedules` not created; no `Jadwal` autocorrect | PASS (preserved per B02) |
| `Compiring Usage Wifi/GSM` (T4 C5/C8) | Not in safe subset — `device_managements` not created; no `Comparing` autocorrect | PASS (B03) |
| `alias_raw` exact incl double-space | `aliasRaw` exact trimmed, `aliasNormalized` view S1+S2 separate | PASS (ALIAS_MATCHING_RULES) |
| `Lokal Offtake SKU` raw (grouping) vs alias `SKUD` | `SKU` raw verbatim in grouping CSV `75 SKUD alias` / `4 SKU channel` preserved; never `SKU→SKUD` | PASS (B11 Unsafe forbidden) |
| `115` tcW width (B01) | No numeric `115` column invented; schema has no `115` business value | PASS |

## 7. Snapshot Integrity — 13 LAMP snapshot, isolation PASS

| Check | Expected | Actual | Verdict |
|---|---|---|---|
| `reports` count | 1 (LAMPUNG) | 1 `cmuum54h` area=LAMPUNG period 2026-08-21..2026-09-20 | PASS |
| `report_devices` count | 13 LAMP (gap 0000175 not invented) | 13 | PASS |
| Subs snapshot | `0000163`…`0000174`,`0000176` (13, no 0000175) | `0000163,0000164,0000165,0000166,0000167,0000168,0000169,0000170,0000171,0000172,0000173,0000174,0000176` | PASS |
| `has 0000175` in snapshot | false | false | PASS |
| `LAMP filter 13` | 13 | 13 | PASS |
| Isolation after master change | snapshot alias unchanged after `devices.aliasRaw` mutate | `before '(REG 1) LAMP_OMM'` / `after '(REG 1) LAMP_OMM'` (no `_CHANGED`) → **PASS** | PASS |
| `groupingChannelRaw` | denormalized `Operation 1…` verbatim `SKU` or null (raw-only subset has null until grouping import) | null (correct per CONDITIONAL GO — grouping not imported to snapshot yet) | PASS |

History not mutated by current `devices` update (AGENTS §7).

## 8. Grouping Raw Verification — 76 rows → PASS

| Source | Headers | Data rows | Verdict |
|---|---|---|---|
| `Rekapitulasi_Grouping_Channel_POC.csv` | `No. | Alias | Lokasi | Grouping / Channel` | 76 | PASS |
| SKU channel rows | `SKU` substring | 4 rows (e.g. `LAMP_OFFTAKE_SKUD-1 … Lokal Offtake SKU`) | raw preserved |
| SKUD alias rows | `SKUD` | 4 rows (`LAMP_OFFTAKE_SKUD-1/2`, `LAMP_SEC_SKUD-1` etc.) | never SKUD→SKU |
| `has 0000175` in grouping | false | false | PASS |

## 9. Import Logs & Conflict Records → PASS

| Log | Source | Type | Status | inserted | skipped | failed | Conflicts | fileHash (12) |
|---|---|---|---|---|---|---|---|
| `cmuum54b` | `Rekapitulasi_Perangkat_Radio_POC.csv` | `DEVICES_CSV` | `SUCCESS` | 75 | 0 | 0 | 0 | `3f55cfb588a9` |

`import_logs` count 1 → PASS (expected 1), `conflict_records` count 0 → PASS (0 conflicts in clean CSV; `aliasRaw`/`subscribeNumber`/`serialNumber` exact, no double-space duplicate in CSV file itself).

## 10. Blocked Fields Still TBD (must be nullable STRING raw or absent) → PASS

Safe subset correctly **does not** create `device_managements` typed columns — `wifi/gsm/comparison/quota parsed`, `ComparisonOperator`/`GsmQuotaFlag` enums, `P-1`, `CorrectiveStatus`, `SharePointSourceType` remain `raw STRING` or absent. `Device` has no `@unique` on `aliasRaw`/`subscribeNumber`/`serialNumber` (checked via `schema.prisma` — no `@unique` on those fields) → PASS per `PRISMA_GO_GATE` (BLOCKED until B10/B11).

XLSX vs CSV cross-check: `exceljs` not installed in dev, skipped — not required for audit; CSV 75 vs DB 75 already covers source truth. PDF/Date/SharePoint/P-1 sources remain TBD per `FINAL_BLOCKER_STATUS` 7 DEFER.

## Verdict

**AUDIT H.1 → PASS**

- 75 source vs 75 DB record-by-record MATCH (not COUNT-only)
- 13 LAMP snapshot isolated from current master
- No `0000175`, no `115` value, no `Jadwal`/`Comparing`/`SKUD` autocorrect
- 1 ImportLog SUCCESS 75/0/0, 0 conflicts, STRING identifiers preserved

**Next:** PLAN I (when B04–B06/B13b CONFIRM) to promote `device_managements` typed + `@@unique` + `CALCULATION_RULES`. No new migration required for this audit.

## Artifacts

- `scripts/audit_h1.js` (record-by-record: `alias/serial/subscribe/GSM/IMEI/radio_type/location` + snapshot isolation + `115` tcW check)
- DB state: `rmars-postgres:5435/rmars_dev` — `devices 75`, `reports 1`, `report_devices 13`, `import_logs 1`, `conflict_records 0`
- Source `LastWriteTime` 10/1 04:24 unchanged, no file modified

## Traceability

`FORENSIC_REPORT §6` grids/`BFBFBF`/`gridSpan`, `FIELD_MAPPING 2.1-2.4` (`SOURCE_AMBIGUITY`), `CONFLICT_LOG` 75 vs 76 double space/gap/SKU, `CHECKBOX_SPEC` (`w:checkBox 0`), `CALCULATION_RULES` TBD, `AGENTS §5/§6/§7/§11/§15/§17/§24`, `PIC_SIGNOFF_QUESTIONNAIRE` 7 CONFIRM + 7 DEFER, `F2.1` normalized (14 detail `[x]`), `PRISMA_GO_GATE` CONDITIONAL GO, `FINAL_*` provisional contracts.
