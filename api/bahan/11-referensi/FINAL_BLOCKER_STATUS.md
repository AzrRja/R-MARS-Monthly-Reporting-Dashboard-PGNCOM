# FINAL_BLOCKER_STATUS — R-MARS (PLAN F.2)

**STRICT VALIDATION — SOURCE FILES WERE NOT MODIFIED — NO CODE — NO Prisma**

Generated: 2026-10-02 | Phase: PLAN F.2 Final Blocker Status (provisional, pending human PIC signature)
Input: `PIC_SIGNOFF_QUESTIONNAIRE.md` (assistant-filled, 7× A/REFERENCE/O/N/REPRODUCE ticked → provisional CONFIRM, 6× DEFER → TBD) validated as **Conditional Pass** (`F2_DECISION_GATE_REPORT.md` — detail Status lines unticked, formal defect, treated provisional). `BLOCKER_REGISTER.md` B01–B13 OPEN was authoritative; this is its final status.

Sources unchanged 10/1 04:24: `MONTHLY REPORT…September.docx` 6,763,476 (`document.xml` 3,391,904, 8 tables), `Database_Perangkat_Radio_POC_PGN.xlsx` 2 sheets, CSV 75/76, PDFs 7pp+1pp. Forensic: `FORENSIC_REPORT §6` (grids `536/3365/…`, `BFBFBF w=115`, `gridSpan [1,1,4,8,2]`), `FIELD_MAPPING 2.1-2.4`, `CONFLICT_LOG`, `CHECKBOX_SPEC` (`w:checkBox 0`), `CALCULATION_RULES` (all TBD).

> `B01 115` is `tcW w=115 type=pct` width. Never correct `Jawal`/`Compiring` silently. `DEFER / KEEP RAW / TBD` is valid when source insufficient.

## Summary

| State | Count | IDs |
|---|---|---|
| **RESOLVED provisional** (CONFIRM ticked A) | 7 | B01 SPACER, B02 PRESERVE Jawal, B03 PRESERVE Compiring, B07 OMITTED, B08 O/N, B09 REPRODUCE, B13a REFERENCE |
| **TBD / BLOCKED** (DEFER / KEEP RAW) | 6 + 1 split | B04 `-`, B05 `> <`, B06 `664/741`, B10 0000175, B11 SKU/SKUD, B12 P-1, B13b quota (B13 split a/b) |
| **Total** | 13 (14 with split) | — |

Provisional = validated tick as A/DEFER but formal Status line + `Catatan PIC` + human `Tanda Tangan PIC` missing; until signed, RESOLVED is provisional.

## Detail

| ID | Issue | PIC Ticked | Final Status | Evidence | Final Semantic | Remaining Risk / Required Action |
|---|---|---|---|---|---|---|
| B01 | T2 C5 `BFBFBF` 115 pct | A SPACER | **RESOLVED provisional** | `FORENSIC T2 R00 C5 txt='' sh=BFBFBF w=115(pct)` 7 `gridCol`, data rows 3 cells gray spacer; `FIELD_MAPPING 2.1` `SOURCE_AMBIGUITY` | Spacer visual, not field; `SOURCE_TEXT=""` | Needs formal Status `[x] CONFIRM` + human signature; generator reproduces `sh=BFBFBF w=115` per `AGENTS §11.6` |
| B02 | `Jawal` | A PRESERVE | **RESOLVED provisional** | `FORENSIC T2 R00 C6 'Jawal Rencana Periode Berikutnya'` verbatim | `SOURCE_TEXT="Jawal"` preserved; `canonical_candidate="Jadwal"` INFERRED separate | Needs Status CONFIRM; column `planned_next` with comment |
| B03 | `Compiring` ×2 | A PRESERVE | **RESOLVED provisional** | `FORENSIC T4 R00 C5/C8 'Compiring Usage Wifi/GSM'` verbatim | `SOURCE_TEXT="Compiring"` preserved; `canonical="Comparing"` INFERRED | Needs Status CONFIRM; comparisons BLOCKED until B05 |
| B04 | `-` (IMEI + T4) | KEEP RAW (IMEI ok, T4 second Q empty) | **TBD / BLOCKED** | `FORENSIC T4` R09–R13 `"-"`, `devices.imei "-""` | `"-"` verbatim `STRING`; `parsed null` candidate | **Missing tick** on T4 second sub-Q + `Catatan PIC`; per-column `null` vs `0` vs `N/A` undecided |
| B05 | `> <` & 80% | D/E DEFER | **TBD / BLOCKED** | `FORENSIC T4` only `> < -`, no legend; `CALCULATION_RULES §2–4` INFERRED | `> <` remain `raw STRING`; `GT/LT` enum BLOCKED | Needs `Catatan PIC`; `current vs P-1` vs quota+`1024 vs 1000` unproven |
| B06 | `664/741` | DEFER | **TBD / BLOCKED** | `FORENSIC T4 R02` C2 `664` C3 `741`; header `Last Checked Battery Level (%)` conflated; `05-device-management/` empty | `664/741` remain `raw STRING` verbatim | Needs `Catatan` + workbook sample `Last Checked | Battery | Wifi | Wifi P-1 …` |
| B07 | Last Contact | A OMITTED | **RESOLVED provisional** | Title `* Hapus jika tidak ada` + `FORENSIC TABLE 3` 15×4 no Last Contact col | **NOT REQUIRED** — omitted in Lampung September; `call.last_contact` stays TBD candidate nullable | Needs Status CONFIRM; generator valid without it if omittable |
| B08 | O/N | A O/N + manual | **RESOLVED provisional** | `FORENSIC T5` 16×16 `O/N ×7` h225 `w:checkBox 0` plain cells; P077 `O=OK N=NOK` | Store `OK/NOK`, render `O/N`, NOK optional linkage (AGENTS §13) | Needs Status CONFIRM; low DDL risk |
| B09 | `BFBFBF` shading | A REPRODUCE | **RESOLVED provisional** | `FORENSIC` `BFBFBF` + `tblGrid`/`tblBorders`/`font Aptos` | Reproduce fidelity per `AGENTS §11.6` | Needs Status CONFIRM; visual not DDL blocker |
| B10 | Gap 0000175 | DEFER | **TBD / BLOCKED** | `CONFLICT_LOG #7` `0000174→0000176` gap, DOCX 13 LAMP, XLSX 75 | 13 rows correct, `@@unique` BLOCKED | Needs `Catatan PIC` (retired?); unique BLOCKED |
| B11 | SKU/SKUD | DEFER | **TBD / BLOCKED** | `CONFLICT_LOG #11` `Lokal Offtake SKU` vs alias `SKUD`; `ALIAS_MATCHING_RULES` Unsafe | Raw `SKU` preserved, join BLOCKED | Needs `Catatan PIC`; never `SKU→SKUD` auto |
| B12 | P-1 | DEFER | **TBD / BLOCKED** | `FIELD_MAPPING 2.3` P-1 as `CALCULATED/AUTO` candidate; `05/` empty | History lookup vs workbook TBD | Needs `Catatan` + sample |
| B13a | SharePoint link | A REFERENCE | **RESOLVED provisional** | P086 URL `…/Jadwal PM SIRKOM 2025.xlsx` GUID `{0A799167-…}` — no file | **REFERENCE** (link only), not IMPORTED | Needs Status CONFIRM |
| B13b | GSM 80% quota | TBD (DEFER) | **TBD / BLOCKED** | Header `GSM 80% dari  GB` no value; `CALCULATION_RULES §4` INFERRED | `quota_gb` missing, `1024 vs 1000` TBD, symbols remain `raw STRING` | Needs `Catatan PIC` + quota source per device/contract |

## Gate Impact

- **Blocking DDL (11):** B04, B05, B06, B10, B11, B12, B13b (+ B01/B02/B03 if not provisional) — all `device_managements` typed columns, `preventive_schedules` dates, `call_activities.last_contact`, uniques, `sharepoint` import, quota remain `TBD`.
- **Fidelity/caveat only (2):** B08 (storage READY, rendering caveat), B09 (visual).
- **Provisional RESOLVED 7** can be treated as final for **provisional** contracts (`FINAL_DATA_DICTIONARY.md`, `FINAL_DOMAIN_CONTRACT.md`) pending human ticks + signatures; formal `BLOCKER_REGISTER` stays **OPEN** until signed.

## Required Fixes (from `F2_DECISION_GATE_REPORT`)

1. Tick exactly one detail Status per blocker: B01–B03/B07–B09/B13a `[x] CONFIRM`, B04–B06/B10–B12/B13b `[x] DEFER` (split B04a/b, B13a/b).
2. Tick B04 second sub-question (T4 `"-"`).
3. Split B13 summary into `CONFIRM` (REFERENCE) + `DEFER` (quota).
4. Fill `Catatan PIC` for every `DEFER`.
5. Human PIC signature in `Tanda Tangan PIC` table.

## Traceability

`FORENSIC_REPORT §6` grids/`BFBFBF`/`gridSpan`, `FIELD_MAPPING` `SOURCE_AMBIGUITY`/`O=OK` P077, `CONFLICT_LOG` 75 vs 76 double space/gap/SKU, `CHECKBOX_SPEC` `w:checkBox 0`, `CALCULATION_RULES` TBD, `AGENTS §5/§6/§7/§11/§15/§17/§24`. No source invented, no file modified.
