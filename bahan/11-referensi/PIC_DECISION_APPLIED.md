# PIC_DECISION_APPLIED — R-MARS (PLAN F.2)

**DECISION APPLICATION / CONTRACT FINALIZATION ONLY — NO CODE — NO Prisma — NO migration — NO PostgreSQL — NO NestJS — NO DOCX generator — NO UI — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 | Phase: PLAN F.2 | Authoritative input: `PIC_SIGNOFF_QUESTIONNAIRE.md` (empty — no `[x]` ticks, no PIC notes, no signatures)

Sources (unchanged):
- `MONTHLY REPORT REGION I AREA LAMPUNG September.docx` 6,763,476 bytes, `word/document.xml` 3,391,904 bytes, 134 ZIP parts, 84 `word/media`, 5 `sectPr`, 8 tables (T0 76×9, T1 77×4, T2 14×7, T3 15×4, T4 14×10, T5 16×16 PRIMARY, T6 11×7, T7 14×5)
- `Database_Perangkat_Radio_POC_PGN.xlsx` 2 sheets, `Rekapitulasi_Perangkat_Radio_POC.csv` 75, `Rekapitulasi_Grouping_Channel_POC.csv` 76, `Database_Perangkat.pdf` 7pp, `surat izin masuk installasi.pdf` 1pp Page 25/26
- Prior: `FORENSIC_REPORT.md`, `FIELD_MAPPING_2.1-2.4.md`, `CONFLICT_LOG.md`, `CHECKBOX_SPEC.md`, `DATA_DICTIONARY.md`, `DATA_CONFLICT_POLICY.md` (Rules 1–8), `ALIAS_MATCHING_RULES.md`, `CALCULATION_RULES.md`, `BLOCKER_REGISTER.md` (B01–B13 OPEN), `DOMAIN_MODEL.md`, `DATABASE_SCHEMA_PROPOSAL.md`, `REPORT_DATA_CONTRACT.md`, `PRISMA_READINESS.md` (PRISMA = BLOCKED), `PIC_DECISION_GATE.md`

> **Critical rule (PLAN F.2 §2):** `PIC_SIGNOFF_QUESTIONNAIRE.md` is the authoritative decision source. `CONFIRM` → apply proposed handling, `CORRECT` → apply PIC corrected value, `DEFER` / `PIC_REQUIRED` / **empty (no tick)** → **remain TBD / BLOCKED**. Never convert `DEFER` → `RESOLVED`. Never infer a missing answer. This document applies that rule literally.

## Input Audit

`PIC_SIGNOFF_QUESTIONNAIRE.md` was read character-by-character. Result: **0 ticked boxes**, **0 `Catatan PIC` entries**, **0 signatures**, **13× `[ ] CONFIRM [ ] CORRECT [ ] DEFER [ ] PIC_REQUIRED` all unticked**. Therefore **all B01–B13 are DEFER / PIC_REQUIRED → remain TBD / BLOCKED**. No new semantics are invented. No source file is modified.

---

## Per-Blocker Records (B01–B13)

### B01 — T2 C5 `BFBFBF` 115 pct — Spacer vs Field
- **PIC Decision:** *(empty — no tick)* → **DEFER**
- **Status:** **TBD / BLOCKED — OPEN** (unchanged from `BLOCKER_REGISTER` OPEN)
- **Evidence:** `FORENSIC_REPORT §6 TABLE 2` R00 C5 `txt='' sh=BFBFBF w=115(pct)`, `tblGrid` 7 widths `['536','3365','1207','1236','1947','224','1221']`, `tblW 5000 pct`, data rows R01–R13 each 3 cells (C2 gray spacer). `FIELD_MAPPING 2.1` `SOURCE_AMBIGUITY`. `115` is `tcW w=115 type=pct` width, not value.
- **Final Semantic Meaning:** **TBD** — spacer vs hidden field not established.
- **Canonical Representation:** **TBD** — no canonical field; `spacer_col_c5` remains candidate excluded.
- **Raw Representation:** `""` empty header, `sh=BFBFBF w=115` verbatim preserved.
- **Database Type:** **No column** — `preventive_schedules` stays 5 data columns + FK; C5 excluded until PIC says field. (`DATABASE_SCHEMA_PROPOSAL §5` spacer excluded)
- **Nullable:** N/A
- **Unique:** N/A
- **Enum:** N/A
- **Generator Impact:** **Preserve raw** — reproduce gray 115 pct spacer via `tblGrid`/`tcW`/`shd` fidelity if `AGENTS §11.6` required; or collapse to 6 cols only if PIC later says `HAPUS`. Until then, **preserve**.
- **Remaining Risk:** Column count remains BLOCKED; schema wrong if C5 is field. Needs PIC tick `SPACER`/`FIELD`/`HAPUS`.

### B02 — `Jawal` Typo — `Jawal Rencana Periode Berikutnya`
- **PIC Decision:** **DEFER** (empty)
- **Status:** **TBD / BLOCKED — OPEN**
- **Evidence:** `FORENSIC T2 R00 C6 txt='Jawal Rencana Periode Berikutnya'` verbatim, single source DOCX T2, `FIELD_MAPPING 2.1` `SOURCE_TEXT="Jawal"`, `NORMALIZED="Jadwal"` INFERRED.
- **Final Semantic Meaning:** **TBD** — `Jawal` vs `Jadwal` canonical not decided.
- **Canonical Representation:** `canonical_candidate="Jadwal"` **INFERRED**, `source_text="Jawal"` preserved separately.
- **Raw Representation:** `"Jawal Rencana Periode Berikutnya"` verbatim.
- **Database Type:** `preventive_schedules.planned_next` remains **`STRING` raw + `DATE` parsed candidate nullable** — typed `DATE` BLOCKED (also date vs string TBD). Column name `planned_next` with comment `SOURCE_TEXT Jawal`.
- **Nullable:** YES
- **Unique:** N/A
- **Enum:** N/A
- **Generator Impact:** **Preserve `Jawal`** literally in generated DOCX until PIC approves `Jadwal` (versioned template swap per `PIC_DECISION_GATE` B02).
- **Remaining Risk:** Naming/fidelity mismatch if silently corrected. Needs PIC `PRESERVE` vs `CORRECT`.

### B03 — `Compiring` Typo ×2 — T4 Headers
- **PIC Decision:** **DEFER**
- **Status:** **TBD / BLOCKED — OPEN**
- **Evidence:** `FORENSIC T4 R00 C5 'Compiring Usage Wifi'`, C8 `'Compiring Usage GSM'` verbatim. `NORMALIZED="Comparing"` INFERRED.
- **Final Semantic Meaning:** **TBD** — `Comparing` INFERRED not source.
- **Canonical Representation:** `canonical="Comparing"` INFERRED, `source_text="Compiring"` preserved.
- **Raw Representation:** `"Compiring Usage Wifi"` / `"Compiring Usage GSM"` verbatim.
- **Database Type:** `device_managements.wifi_comparison_raw` / `gsm_comparison_raw` remain **`STRING` `">"/"<"/"-"/blank** verbatim; typed `GT/LT` BLOCKED (B05). No `@@unique`.
- **Nullable:** YES
- **Unique:** N/A
- **Enum:** `ComparisonOperator` BLOCKED (see B05).
- **Generator Impact:** Preserve `Compiring` literally in header until PIC says `Comparing`.
- **Remaining Risk:** Canonical naming TBD; comparisons cannot be typed.

### B04 — `-` Semantics — T4 Cells & IMEI `"-"`
- **PIC Decision:** **DEFER** (both IMEI and T4 sub-questions empty)
- **Status:** **TBD / BLOCKED — OPEN**
- **Evidence:** `FORENSIC T4` R09–R13 `"-"` under `GSM 80%` / comparisons, R01 `> <`; `devices.imei_1/2` XLSX/CSV/PDF `"-"` for VM580D/PNC360s. `DATA_DICTIONARY §F` `"-" → UNRESOLVED`.
- **Final Semantic Meaning:** **TBD** — not established whether `"-"` = `null` / `0` / `N/A` / `not measured` / `not applicable` / `placeholder`.
- **Canonical Representation:** **TBD** — per-column `NULL` candidate INFERRED but not final.
- **Raw Representation:** `"-"` verbatim in `*_raw STRING`.
- **Database Type:** All `*_raw` remain **`STRING`** verbatim `"-"`; `parsed_*` nullable typed (`INTEGER` battery/wifi/GSM, `BOOLEAN` 80%) remain **BLOCKED null** — never coerce `"-"→0`.
- **Nullable:** `raw_*` YES (string `"-"` allowed); `parsed_*` YES nullable.
- **Unique:** N/A (but `imei_1/2` `"-"` affects uniqueness — stays nullable).
- **Enum:** N/A
- **Generator Impact:** Render `"-"` literally; calculations treat `"-"` as **not a number**, not `0`.
- **Remaining Risk:** Nullability + calculation null handling BLOCKED; per-column PIC table required (IMEI `"-"→null`? T4 `"-"→null`?).

### B05 — `>` / `<` & `GSM 80%` Semantics
- **PIC Decision:** **DEFER**
- **Status:** **TBD / BLOCKED — OPEN** (critical path)
- **Evidence:** `FORENSIC T4` R01–R13 only symbols `> < -` in comparison/80% cols, numerics only R02 `664/741`. No legend. `CALCULATION_RULES §2–4` formulas `current vs P-1 → >/<` and `current >= quota*0.8` are INFERRED.
- **Final Semantic Meaning:** **TBD** — `>` = `current > P-1` vs threshold vs quota not proven; `GSM 80%` rule not proven.
- **Canonical Representation:** `GT` / `LT` INFERRED candidates.
- **Raw Representation:** `">"` / `"<"` / `"-"` / `""` verbatim in `wifi_comparison_raw`/`gsm_comparison_raw`/`gsm_80pct_raw` STRING.
- **Database Type:** Raw `STRING` enum `">"/"<"/"-"` verbatim; typed `ComparisonOperator GT/LT/EQ/UNKNOWN` and `GsmQuotaFlag` remain **BLOCKED** — no hard-coded formula.
- **Nullable:** YES
- **Unique:** N/A
- **Enum:** `ComparisonOperator`, `GsmQuotaFlag` **BLOCKED** (see §4).
- **Generator Impact:** Cannot compute comparisons/80% — preserve raw symbols; generator passthrough only.
- **Remaining Risk:** `device_managements` completely BLOCKED; needs PIC rule `current vs P-1` + quota source + `1024 vs 1000`.

### B06 — `664` / `741` Alignment — T4 R02
- **PIC Decision:** **DEFER** (no workbook tick, no mapping)
- **Status:** **TBD / BLOCKED — OPEN**
- **Evidence:** `FORENSIC T4 R02` C2 `664`, C3 `741`, C4 `<`, C5 `<`; header `Last Checked Battery Level (%)` conflates two concepts; `tblGrid` `687/3245/1033/856/1205/…`; `05-device-management/` empty, no XLSX sheet for P-1.
- **Final Semantic Meaning:** **TBD** — `664` is `Battery` vs `Wifi` vs `Last Checked` not established.
- **Canonical Representation:** **TBD** — no assignment to `wifi_current` / `battery_level` / `last_checked`.
- **Raw Representation:** `"664"`, `"741"` verbatim in row R02 raw cells.
- **Database Type:** All `device_managements` `*_raw STRING` verbatim; `parsed_* INTEGER` BLOCKED — risk of import corruption if typed to wrong field.
- **Nullable:** YES
- **Unique:** N/A
- **Enum:** N/A
- **Generator Impact:** Preserve raw row verbatim; do not map `664→wifi_current_parsed`.
- **Remaining Risk:** **Highest import-corruption risk** — needs one real Device Management workbook row mapping `Last Checked | Battery | Wifi | Wifi P-1 | …`.

### B07 — Last Contact — `Call Duration dan Date-Time Last Contact` (4 cols only)
- **PIC Decision:** **DEFER**
- **Status:** **TBD / BLOCKED — OPEN**
- **Evidence:** Section title P060 `Call Duration dan Date-Time Last Contact ( DIISI SESUAI AREA MASING) * Hapus jika tidak ada di lokasi.`; `FORENSIC TABLE 3` 15×4 grid `564/3419/1384/1458` headers `No.|Alias|Subscribe Number|Call Duration (Minutes) Periode Saat Ini` — 4 cols, no `Last Contact`; Note P063 human total `1 Jam 41 Menit 54 Detik`.
- **Final Semantic Meaning:** **TBD** — omitted per `Hapus jika tidak ada` vs moved table not proven.
- **Canonical Representation:** `call.last_contact` **TBD CANDIDATE** `DATETIME nullable`.
- **Raw Representation:** No column — no raw.
- **Database Type:** **No column** — do not add `DATETIME` until PIC says required + format `YYYY-MM-DD HH:mm` + source `IMPORTED`/`MANUAL`/`POC`.
- **Nullable:** TBD
- **Unique:** N/A
- **Enum:** N/A
- **Generator Impact:** Generator valid without `last_contact` if PIC says omittable per area (A). If B, contract needs format/timezone.
- **Remaining Risk:** `call_activities.last_contact` BLOCKED; reports without it remain valid only if PIC confirms A.

### B08 — O/N Semantics — T5 `O`/`N` vs `OK`/`NOK`; NOK→Corrective linkage
- **PIC Decision:** **DEFER**
- **Status:** **TBD (rendering & linkage) / STORAGE READY — OPEN with caveat**
- **Evidence:** `FORENSIC T5` 16×16 `gridSpan [1,1,4,8,2]`/`[1,1,2×7]`/`O/N ×7` h225, 13 data rows empty `w:t=0`; `CHECKBOX_SPEC` `w:checkBox 0`, `w:sym 195` not T5, `U+2610 1` not T5 → **PLAIN EMPTY CELLS**; Note P077 `O = OK, N = NOK`.
- **Final Semantic Meaning:** Storage `OK | NOK | TBD(null)` CONFIRMED mapping `O→OK N→NOK` per P077; **rendering** `O/N` letters vs `☐/☑` is TBD; **linkage** NOK→Corrective is `AGENTS §13` optional not auto until PIC says auto.
- **Canonical Representation:** `OK`/`NOK` (store), `O`/`N` (render).
- **Raw Representation:** `"O"` / `"N"` letters verbatim in DOCX.
- **Database Type:** `preventive_inspections` 7 params **`ENUM OK/NOK nullable`** — **READY_WITH_CAVEATS** (storage confirmed).
- **Nullable:** YES (null = not inspected / TBD)
- **Unique:** N/A
- **Enum:** `InspectionStatus OK/NOK` **READY_WITH_CAVEATS** (rendering caveat).
- **Generator Impact:** Default render `OK→"O" NOK→"N"`; alternative `☐/☑` TBD; NOK does not auto-create `corrective_maintenances` until PIC says B.
- **Remaining Risk:** Low DDL risk; fidelity + workflow need PIC tick.

### B09 — `BFBFBF` Shading & Width Fidelity
- **PIC Decision:** **DEFER**
- **Status:** **TBD / OPEN (fidelity, not DDL blocker)**
- **Evidence:** `FORENSIC` T2 C5 `sh=BFBFBF w=115 pct`; T5 headers `TableGrid` no per-cell `shd`; `AGENTS §11.6` preserve header/footer/logos/typography/table/margins/image placement/numbering.
- **Final Semantic Meaning:** **TBD** — whether `BFBFBF` is master style vs incidental spacer gray.
- **Canonical Representation:** N/A (visual).
- **Raw Representation:** `w:shd w:fill="BFBFBF"` + `tblGrid` widths `536/3365/…` verbatim.
- **Database Type:** N/A (visual not DDL).
- **Nullable:** N/A
- **Unique:** N/A
- **Enum:** N/A
- **Generator Impact:** **Preserve** `tblGrid`/`tblBorders`/`shd` per forensic until PIC waives to `COLLAPSE`; `DATABASE_SCHEMA_PROPOSAL` not blocked (visual).
- **Remaining Risk:** Generator fidelity TBD.

### B10 — Gap `0000175` — 13 LAMP Aliases
- **PIC Decision:** **DEFER**
- **Status:** **TBD / BLOCKED — OPEN**
- **Evidence:** `CONFLICT_LOG §2 #7` CSV `0000174 LAMP_SEC_SKUD-1` → `0000176 LAMP_SECURITY` gap; XLSX 75, DOCX T2–T7 13 LAMP, PDF Page 6 71–76 with 75 missing; counts XLSX device 75 vs grouping 76.
- **Final Semantic Meaning:** **TBD** — retired vs missing not proven.
- **Canonical Representation:** 13 LAMP rows correct (no invent `0000175`).
- **Raw Representation:** Gap preserved — `0000175` not invented (Policy Rule 5).
- **Database Type:** `devices` 75 rows; `subscribe_number` stays **`STRING` `^\d{7}$` nullable? NO, but unique BLOCKED**.
- **Nullable:** NO (subscribe required)
- **Unique:** `devices.subscribe_number` **NOT_SAFE_TO_UNIQUE — BLOCKED** until PIC says `RETIRED, 13 rows correct`. Same for `serial_number`/`alias`.
- **Enum:** N/A
- **Generator Impact:** 13 LAMP rows (not 14); gap kept.
- **Remaining Risk:** Unique constraints BLOCKED.

### B11 — `SKU` vs `SKUD` — `Lokal Offtake SKU` Truncated
- **PIC Decision:** **DEFER**
- **Status:** **TBD / BLOCKED — OPEN** (unsafe normalization forbidden)
- **Evidence:** `CONFLICT_LOG #11` grouping `Lokal Offtake SKU` vs alias `LAMP_OFFTAKE_SKUD-1` `LAMP_SEC_SKUD-1/2`; `ALIAS_MATCHING_RULES §4` `SKU→SKUD` is **Unsafe — FORBIDDEN**.
- **Final Semantic Meaning:** **TBD** — canonical `SKU` vs `SKUD` (Sekampung Udik) not decided.
- **Canonical Representation:** `canonical_location_candidate="Lokal Offtake SKUD"` INFERRED, `source_text="Lokal Offtake SKU"` preserved.
- **Raw Representation:** `"Lokal Offtake SKU"` verbatim in `grouping.channel_raw`.
- **Database Type:** `device_groupings.channel_raw` stays **`STRING`** verbatim; normalized join BLOCKED; exploded `groupings` junction UNKNOWN.
- **Nullable:** NO (channel_raw required if grouping exists)
- **Unique:** Normalized join **BLOCKED**
- **Enum:** N/A
- **Generator Impact:** Never auto-normalize `SKU→SKUD`; keep raw in generated DOCX; join uses exact or safe-normalized only.
- **Remaining Risk:** Join failure if mismatch persists.

### B12 — `P-1` Source — `Wifi P-1` / `GSM P-1` History Missing
- **PIC Decision:** **DEFER**
- **Status:** **TBD / BLOCKED — OPEN**
- **Evidence:** `FIELD_MAPPING 2.3` `Wifi/GSM P-1` as `CALCULATED/AUTO (history)`; `DATA_DICTIONARY §F`, `CALCULATION_RULES §6` history lookup is **candidate**, not proven; `05-device-management/` empty.
- **Final Semantic Meaning:** **TBD** — history lookup vs workbook import not proven.
- **Canonical Representation:** `wifi_prev`/`gsm_prev` as history lookup from previous `report_devices` is CANDIDATE.
- **Raw Representation:** `wifi_prev_raw`/`gsm_prev_raw` `STRING` nullable from history or workbook.
- **Database Type:** `device_managements.wifi_prev_raw` / `gsm_prev_raw` remain **`STRING` nullable**; `parsed_* INTEGER` BLOCKED.
- **Nullable:** YES
- **Unique:** N/A
- **Enum:** N/A
- **Generator Impact:** Auto-populate from previous report if PIC later says `HISTORY LOOKUP`; else staff import/workbook. Until then, keep raw.
- **Remaining Risk:** `P-1` fetch is CANDIDATE not CONFIRMED; needs example workbook.

### B13 — SharePoint Schema + GSM 80% Quota — URL Only, No File
- **PIC Decision:** **DEFER** (both sub-questions empty)
- **Status:** **TBD / BLOCKED — OPEN**
- **Evidence:** P084–P086 `Jadwal dan Realisasi bisa di isi di link sharepoint berikut` + URL `https://pgascom.sharepoint.com/:x:/r/sites/ROSUMBAGUT398/…/Jadwal%20PM%20SIRKOM%202025.xlsx&action=default` GUID `{0A799167-…}`; header T4 `GSM 80% dari  GB` (quota value missing); `DATA_DICTIONARY §I` `REFERENCE/EXTERNAL_SOURCE` TBD vs `IMPORTED`; `CALCULATION_RULES §4` formula `quota_gb*1024*0.8` INFERRED.
- **Final Semantic Meaning:** **TBD** — `REFERENCE` vs `IMPORTED` not decided; quota source + `1024 vs 1000` not proven.
- **Canonical Representation:** `sharepoint_references` as `REFERENCE` (URL + display text only) INFERRED; `gsm_quota_gb`/`is_80pct_exceeded` TBD.
- **Raw Representation:** URL string verbatim; `GSM 80%` symbols `> < -` verbatim in `gsm_80pct_raw STRING`.
- **Database Type:** `sharepoint_references.url`/`display_name` **YES `STRING`**; `source_type`/`external_guid`/`gsm_quota_gb`/`is_80pct_exceeded` remain **TBD** `STRING/ENUM/DECIMAL/BOOLEAN nullable` BLOCKED.
- **Nullable:** `quota_gb` YES TBD
- **Unique:** N/A
- **Enum:** `SharePointSourceType`, `GsmQuotaFlag` **BLOCKED**
- **Generator Impact:** SharePoint stays **REFERENCE** (link only) until PIC says `IMPORTED` + provides sample; 80% cannot be computed.
- **Remaining Risk:** Schedule import + quota calculation BLOCKED; needs sample `Jadwal PM SIRKOM 2025.xlsx` + quota definition per device/contract.

---

## Summary Table

| ID | PIC Decision | Status | DB Type Final | Prisma Gate |
|---|---|---|---|---|
| B01 C5 `BFBFBF` | DEFER | TBD / BLOCKED | No column (spacer candidate) | BLOCKED (column count) |
| B02 `Jawal` | DEFER | TBD / BLOCKED | `STRING raw + DATE parsed candidate` | BLOCKED (naming) |
| B03 `Compiring` | DEFER | TBD / BLOCKED | `STRING raw` | BLOCKED |
| B04 `-` | DEFER | TBD / BLOCKED | `STRING raw` + `parsed nullable` BLOCKED | BLOCKED (null handling) |
| B05 `> <` +80% | DEFER | TBD / BLOCKED | `STRING raw` enum BLOCKED | **BLOCKED (critical path)** |
| B06 `664/741` | DEFER | TBD / BLOCKED | `STRING raw` typed BLOCKED | **BLOCKED (corruption risk)** |
| B07 Last Contact | DEFER | TBD / BLOCKED | No column (TBD candidate) | BLOCKED |
| B08 O/N | DEFER | STORAGE READY / rendering TBD | `ENUM OK/NOK nullable` READY_WITH_CAVEATS | caveat only |
| B09 `BFBFBF` | DEFER | TBD / OPEN (fidelity) | N/A visual | caveat only |
| B10 0000175 | DEFER | TBD / BLOCKED | `STRING` unique BLOCKED | BLOCKED (unique) |
| B11 SKU/SKUD | DEFER | TBD / BLOCKED | `STRING raw` join BLOCKED | BLOCKED (join) |
| B12 P-1 | DEFER | TBD / BLOCKED | `STRING raw` parsed BLOCKED | BLOCKED |
| B13 SharePoint/80% | DEFER | TBD / BLOCKED | `STRING raw` typed BLOCKED | **BLOCKED** |
| **Overall** | **All 13 DEFER** | **13 OPEN (11 blocking DDL, 2 fidelity)** | — | **PRISMA = BLOCKED** |

**PRISMA Verdict (unchanged from `PRISMA_READINESS.md` and `PIC_DECISION_GATE.md §5`):**

**PRISMA = BLOCKED**

`device_managements` (B03,B04,B05,B06,B12,B13) is the critical path — 6 blockers prevent any wifi/gsm/comparison/quota column beyond `raw_* STRING`. `preventive_schedules` (B01/B02/B13) and `sharepoint_references` (B13) also block column count/import. Uniques (`alias/subscribe_number/serial_number`) blocked by B10/B11 + spacing (`CONFLICT_LOG #1–2`). Enums `ComparisonOperator/GsmQuotaFlag/CorrectiveStatus/SharePointSourceType` blocked by B05/B13. No `schema.prisma`, migration, SQL, PostgreSQL table, NestJS, TypeScript implementation, DOCX generator, or UI may be created. Minimum gate remains **B04–B06 + B07/B13 + B01** `CONFIRM`/`CORRECT`. Domain model stays **mature as design contract** (`READY` 4, `READY_WITH_CAVEATS` 6, `BLOCKED` 3) but not safe to migrate.

## Next Step for PIC

Fill `PIC_SIGNOFF_QUESTIONNAIRE.md` (tick `[x]` per B01–B13, add `Catatan PIC`, sign bottom table). After any `CONFIRM`/`CORRECT`, regenerate this applied record — only then can `TBD` become `RESOLVED` and `BLOCKED` become `READY`.

## Traceability

- `FORENSIC_REPORT §6` grids (`536/3365/…`, `BFBFBF w=115`, `gridSpan [1,1,4,8,2]`), `word/media` 84, `sectPr` 5, `w:checkBox 0` plain cells
- `FIELD_MAPPING 2.1–2.4` `SOURCE_AMBIGUITY` / `O=OK` P077
- `CONFLICT_LOG` 75 vs 76, `MDN_SECURITY_GLUGUR` double, `MDN_ KOORD`, `BTM_ OMM`, gap 0000175, SKU/SKUD
- `CHECKBOX_SPEC` `w:checkBox 0` / `w:sym 195 not T5` / `U+2610 1 not T5`
- `CALCULATION_RULES` all formulas TBD
- `AGENTS §5/§6/§7/§11/§15/§17/§24` rules & open questions

No source is invented. No source file is modified. `115` is `tcW w=115 type=pct` width, not value. `PIC_SIGNOFF_QUESTIONNAIRE.md` is empty — therefore all remain `DEFER`.

