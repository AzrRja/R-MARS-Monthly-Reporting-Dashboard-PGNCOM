# PRISMA_READINESS — R-MARS

**DESIGN-ONLY — NO PRISMA SCHEMA — NO MIGRATION — NO APPLICATION CODE — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 | Sources: `DATA_DICTIONARY.md`, `DOMAIN_MODEL.md`, `DATABASE_SCHEMA_PROPOSAL.md`, `REPORT_DATA_CONTRACT.md`, `FORENSIC_REPORT.md` (T0 76×9, T1 77×4, T2 14×7, T3 15×4, T4 14×10, T5 16×16 PRIMARY, T6 11×7, T7 14×5), `FIELD_MAPPING_2.1-2.4.md`, `BLOCKER_REGISTER.md` (B01–B13), `CALCULATION_RULES.md`, `CONFLICT_LOG.md`, `CHECKBOX_SPEC.md`, `AGENTS.md`

> Do not resolve TBD by assumption. Typos `Jawal`/`Compiring` preserved as `SOURCE_TEXT`. All identifiers STRING exact.

---

## 1. Entity Readiness Classification

| Entity | Verdict | Reason | Gating Blockers |
|---|---|---|---|
| `devices` (MASTER) | **READY_WITH_CAVEATS** | PK `device_id` UUID + 8 fields + STRING exact + XLSX/CSV 75 corroborated; structure stable | B10 (gap 0000175), B11 (SKU/SKUD) block unique constraints, not structure |
| `groupings` + `device_groupings` | **READY_WITH_CAVEATS** | `channel_raw` denormalized string + `location_detail` proven (76 rows); whether to explode to junction is TBD | B11 (SKU truncation) |
| `reports` | **READY_WITH_CAVEATS** | `period_start/end` custom, `area` filter 13 LAMP, `template_version` hash, `report_version` separation — all CONFIRMED | `status` enum candidate (AGENTS §24 TBD), `contract_name` TBD stored vs literal |
| `report_devices` (snapshot) | **READY** | AGENTS §7 snapshot `reports→report_devices` FK+copy pattern is CONFIRMED; `(report_id, device_id)` unique is safe | — (B04 IMEI raw vs null is per-device copy, not blocker to entity) |
| `preventive_schedules` (2.1) | **BLOCKED** | T2 14×7 grid has ambiguous column count | **B01** (C5 `BFBFBF` 115 pct spacer vs field), **B02** (`Jawal`), **B13** SharePoint schema if imported |
| `call_activities` (2.2) | **READY_WITH_CAVEATS** | `raw_duration` HH:MM:SS + `subscribe_number` STRING exact are CONFIRMED (13 rows) | **B07** (Last Contact no column), total `CALCULATED vs MANUAL` TBD (CALCULATION_RULES §1) |
| `device_managements` (2.3) | **BLOCKED** | T4 14×10 heavily ambiguous: `-/></<`/`664` mixed, header conflation, `Compiring` typo | **B03, B04, B05, B06, B12, B13** (quota) — all must resolve before typed columns can be finalized |
| `preventive_inspections` (2.4 PRIMARY) | **READY_WITH_CAVEATS** | 7 params × O/N = 14 leaves hierarchy CONFIRMED by XML `gridSpan [1,1,4,8,2]`/`[1,1,2×7]`/`O/N ×7`; `O→OK N→NOK` confirmed P077 | **B08** (render `O/N` vs ☐/☑ + NOK→corrective linkage), **B09** (BFBFBF shading fidelity) — rendering, not storage |
| `corrective_maintenances` (2.5) | **READY_WITH_CAVEATS** | `date/alias/location/anomaly/solution/status` header proven T6 11×7; empty rows ≠ records (0..N transactional) is CONFIRMED | `status` enum values not evidenced — **TBD BLOCKED** for enum only |
| `evidences` (2.7) | **READY_WITH_CAVEATS** | T7 14×5 3 refs + `word/media` 84 + AGENTS §10 MinIO/S3 + §14 metadata — `EVIDENCE_REFERENCE` logical type is CONFIRMED | Mandatory evidence rules **TBD** (AGENTS §24); file key vs URL is reference not DDL blocker |
| `permit_attachments` | **READY** | Supporting doc 1pp Page 25/26, `Microsoft Word LTSC`, AGENTS §15 scan as `PDF/JPG/PNG` attachment — structure CONFIRMED | — (OCR optional non-blocking) |
| `sharepoint_references` | **BLOCKED** | P086 URL + display text proven, but data schema unknown | **B13** (is it `REFERENCE` vs `IMPORTED`? columns/format of `Jadwal PM SIRKOM 2025.xlsx` missing) |
| `import_logs` + `conflict_records` (AUDIT/RAW) | **READY** | AGENTS §17.7 summary `inserted/updated/skipped/failed` + `DATA_CONFLICT_POLICY` Rules 1–8 — append-only audit is CONFIRMED | — |
| `report_files` / `template_version` | **READY** | AGENTS §11.4 versioning separation `template_version` (hash) vs `report_version` (inc) is CONFIRMED | — |

**Summary:** **READY 4**, **READY_WITH_CAVEATS 6**, **BLOCKED 3** (`preventive_schedules`, `device_managements`, `sharepoint_references`).

---

## 2. Blocker Gate — B01–B13 → Schema Impact

| Blocker | Affected Entity | Affected Field | Schema Impact | Can Proceed? |
|---|---|---|---|---|
| **B01** T2 C5 empty gray `BFBFBF` 115 pct | `preventive_schedules` | Entire table column count (7 vs 6) | If C5 is spacer, schema has 5 cols + FK; if hidden field, schema missing column | **NO** — exclude C5 until PIC says spacer |
| **B02** `Jawal` typo | `preventive_schedules` | `planned_next` header `SOURCE_TEXT="Jawal"` | `canonical_candidate="Jadwal"` INFERRED; silent correction diverges from template fidelity | **NO** — keep `source_text` + `canonical_candidate`, do not rename column |
| **B03** `Compiring` typo ×2 | `device_managements` | `wifi_comparison_raw`, `gsm_comparison_raw` headers | `canonical="Comparing"` INFERRED; typo preserved as raw | **NO** — store raw header text, caveat canonical |
| **B04** `"-"` semantics | `devices.imei_*`, `device_managements.*_raw`, `evidences` | `"-"` vs `null` vs `0` vs `N/A` | Nullable vs string `"-"` vs typed null changes column type + calculation null handling | **NO** — keep `raw_* STRING`, `parsed_*` nullable, canonical `null` INFERRED not final |
| **B05** `">"/"<"` semantics | `device_managements` | `wifi_comparison`, `gsm_comparison`, `gsm_80pct_raw` | Formula `current vs prev` vs threshold vs quota unknown | **NO** — comparisons remain `TBD` enum; generator cannot hard-code |
| **B06** `664`/`741` alignment | `device_managements` | `last_checked_raw`/`battery_level_raw` vs `wifi_current` | Wrong column → import corruption; types assigned to wrong field | **NO** — need one real workbook row mapping |
| **B07** Last Contact no column | `call_activities` | `last_contact` datetime | Heading says `Date-Time Last Contact` but T3 has 4 cols only (`SOURCE_AMBIGUITY`) | **NO** — do not add column; keep `TBD` candidate |
| **B08** `O/N` semantics | `preventive_inspections` | All 7 `*_os/app/camera/lcd/network/charge/modulation` + rendering | Storage `OK/NOK` confirmed, rendering `O/N` vs `☐/☑` + NOK→corrective auto? | **YES_WITH_CAVEAT** — storage READY, rendering choice TBD |
| **B09** `BFBFBF` shading | `preventive_schedules` T2 C5 (+ T5 headers) | Visual fidelity per `AGENTS §11.6` | Whether to preserve gray fill `BFBFBF` per cell in generated DOCX | **YES_WITH_CAVEAT** — DDL not blocked, generator fidelity TBD |
| **B10** Gap `0000175` | `devices`, `report_devices`, `call_activities` | `subscribe_number` sequence `0000174`→`0000176` (13 LAMP not 14) | Device retired vs PDF gap — affects row count + unique constraint | **NO** for unique constraint; **YES** for DDL (do not invent row) |
| **B11** `SKU` vs `SKUD` | `groupings`, `device_groupings`, `devices` | `Lokal Offtake SKU` truncated vs alias `LAMP_OFFTAKE_SKUD-1` | Unsafe `SKU→SKUD` would break join; keep raw | **NO** for normalized join; **YES** for `channel_raw` string |
| **B12** P-1 source | `device_managements` | `wifi_prev_raw/parsed`, `gsm_prev_raw/parsed` | History lookup prev `report_devices` vs workbook `05-device-management/` empty | **NO** — `P-1` fetch is CANDIDATE, not CONFIRMED |
| **B13** SharePoint + 80% quota | `sharepoint_references`, `device_managements.gsm_quota_gb/is_80pct_exceeded` | `url` vs data import, `quota_gb` missing, `80%` formula (`1024` vs `1000`) | Schema cannot type `quota_gb` or `is_80pct_exceeded` without source | **NO** — keep `REFERENCE`, quota fields `TBD` |

No blocker is resolved silently. All **NO** remain `UNRESOLVED` per `DATA_CONFLICT_POLICY` Rule 6.

---

## 3. Field Safety Summary

- **Safe for Prisma (typed, non-TBD):** `reports.report_id/region/area/period_start/end/contract_number/template_version/report_version/status/generated_at/created_at`, `devices.device_id/alias_raw/location/radio_type/serial_number/subscribe_number/gsm_number` (+ `imei_*` as nullable STRING with `"-"` kept raw), `report_devices` all snapshot copies + `device_id` FK + `snapshot_at`, `call_activities.raw_duration` HH:MM:SS + `subscribe_number` copy, `preventive_inspections` 7 `OK/NOK` enums + `finding_note`, `corrective_maintenances` except `status` enum, `evidences` 3 refs + meta JSON, `permit_attachments`, `import_logs/conflict_records`, `report_files`.
- **Still ambiguous (keep `raw_* STRING` + `parsed_*/derived_*` nullable, do not hard-type):** all `device_managements` `*-_raw`/`parsed`/`comparison`/`gsm_quota_gb`/`is_80pct_exceeded` (B03–B06, B12, B13), `preventive_schedules.planned_current/realized_current/planned_next` date vs string + `Jawal` canonical (B01/B02/B13), `call_activities.last_contact` + `total_raw/total_seconds` (B07 + CALCULATION_RULES §1 TBD), `groupings` exploded junction (UNKNOWN), `sharepoint_references.source_type` + `external_guid`.

Total distinct canonical fields documented ~65; **~14 TBD** per `DATA_DICTIONARY` Summary remain candidate.

---

## 4. Unique & Enum Safety

- **Unique NOT_SAFE_TO_UNIQUE (BLOCKED until B10/B11 RESOLVED):** `devices.alias` (double space, `MDN_ KOORD`, `BTM_ OMM`), `devices.subscribe_number` (gap 0000175), `devices.serial_number` (needs dedup scan). Do not add `@@unique` until `ALIAS_MATCHING_RULES` exact-match pass is clean + PIC resolves gap. **Safe unique now:** `devices.device_id` PK, `report_devices(report_id, device_id)` composite, `reports(area, period_start, period_end)` candidate with caveat.
- **Enum READY:** `ImportConflictStatus UNRESOLVED/RESOLVED` (CONFIRMED). **READY_WITH_CAVEATS:** `InspectionStatus OK/NOK` (+ `TBD` as null), `ReportStatus DRAFT/REVIEW/GENERATED/ARCHIVED` (workflow TBD §24), `EvidenceType BATTERY/WLAN/GSM/PERMIT`, `ReportDevice` not enum. **BLOCKED/TBD:** `ComparisonOperator GT/LT/EQ` (B05), `GsmQuotaFlag ABOVE_80/BELOW_80` (B13), `CorrectiveStatus` (no values evidenced) — keep as `STRING` with check constraint candidate, not final enum.

---

## 5. Final Gate — 8 Answers + Verdict

1. **Entity yang sudah stable:** `reports`, `report_devices`, `devices`, `permit_attachments`, `import_logs`/`conflict_records`, `report_files`/`template_version` — structure CONFIRMED, ready to model.
2. **Entity yang masih candidate:** `groupings` exploded junction (UNKNOWN), `preventive_schedules` (B01/B02), `device_managements` (B03–B06/B12/B13), `sharepoint_references` (B13), `call_activities.last_contact` + total (B07), `corrective_maintenances.status` enum.
3. **Field yang sudah safe:** identifiers STRING exact `0000163`/`08118…`/`23N07A0001`/15-digit IMEI, `period_start/end`, `alias_raw`, `raw_duration` HH:MM:SS, 7 inspection `OK/NOK` leaves with `O→OK N→NOK` mapping (P077), evidence `object_key` refs, audit timestamps — all traceable to FORENSIC §6 header grids and XLSX/CSV/PDF.
4. **Field yang masih ambiguous:** `Jawal` canonical, `Compiring` canonical, T2 C5 empty gray column, T4 `"-"` semantics, `">"/"<"` vs threshold vs 80% quota, `664/741` column alignment (`Last Checked` vs `Wifi`), `SKU/SKUD` truncation, gap `0000175`, `P-1` source (`05-device-management/` empty), `SharePoint` data import schema, `quota_gb` value + `1024 vs 1000`, `BFBFBF` shading fidelity, `last_contact` format, `status` enums.
5. **Unique constraint yang belum aman:** `devices.alias`, `devices.subscribe_number`, `devices.serial_number` — all `NOT_SAFE_TO_UNIQUE` until B10/B11 + spacing conflicts resolved; import must preview + log conflicts before adding `@@unique` (AGENTS §17).
6. **Enum yang belum aman:** `ComparisonOperator`, `GsmQuotaFlag`, `CorrectiveStatus` — BLOCKED; `InspectionStatus` and `ReportStatus` are READY_WITH_CAVEATS (TBD null handling, workflow TBD).
7. **Blocker yang masih mencegah Prisma:** **B01, B02, B03, B04, B05, B06, B07, B10, B11, B12, B13** = 11 OPEN blocking schema typing or constraint; **B08/B09** are rendering/fidelity caveats (storage ready, generator choice TBD). All 13 remain OPEN (`BLOCKER_REGISTER.md`).
8. **Apakah Prisma schema sudah boleh dibuat?**

**PRISMA = BLOCKED**

`device_managements` (2.3) is the critical path — 6 blockers (B03–B06/B12/B13) prevent typing any wifi/gsm/comparison/quota column as non-string. `preventive_schedules` (B01/B02) and `sharepoint_references` (B13) also block column count/import decision. Promoting `@@unique` on `alias`/`subscribe_number` or hard-coding `CALCULATION_RULES` formulas before PIC decisions would cause silent data loss (Policy Rules 5–7) and import corruption (B06 misalignment). Domain model is **mature as a design contract** but **not safe to migrate**.

**STOP.** Do not create `schema.prisma`, SQL migration, database, NestJS service, API, DOCX generator, or UI. Await PIC decisions on B04–B06 (T4 symbols & alignment) and B07/B13 as minimum gate before Prisma phase.

---

## 6. Traceability

All readiness verdicts derive from `FORENSIC_REPORT §6` grid/tblPr (`536/3365/…`, `BFBFBF`, `gridSpan [1,1,4,8,2]`), `FIELD_MAPPING` evidence columns, `CONFLICT_LOG` counts (XLSX 75 vs CSV 76, `MDN_SECURITY_GLUGUR` double space), `CHECKBOX_SPEC` `w:checkBox 0` plain cells, `CALCULATION_RULES` TBD status, and `AGENTS §5/§6/§7/§11/§15/§17` rules. No new source, no silent normalization.
