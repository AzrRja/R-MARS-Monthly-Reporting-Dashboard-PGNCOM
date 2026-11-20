# FINAL_DOMAIN_CONTRACT — R-MARS

**STRICT VALIDATION — SOURCE FILES WERE NOT MODIFIED — NO CODE — NO Prisma**

Generated: 2026-10-02 | Phase: PLAN F.2 Final Domain/Data Contract (provisional, pending human PIC signature)
Input: `PIC_SIGNOFF_QUESTIONNAIRE.md` (assistant-filled, 7× `[x] A` / `REFERENCE` / `O/N` / `REPRODUCE` + 6× `DEFER` + 1× `TBD`) validated as **Conditional Pass** (`F2_DECISION_GATE_REPORT.md` — formal Status ticks missing, treated provisional). All `DEFER` remain `TBD / BLOCKED`.

Sources unchanged 10/1 04:24: `MONTHLY REPORT…September.docx` 6,763,476 (`document.xml` 3,391,904, 8 tables T0 76×9 T1 77×4 T2 14×7 T3 15×4 T4 14×10 T5 16×16 T6 11×7 T7 14×5), `Database_Perangkat_Radio_POC_PGN.xlsx` 2 sheets, CSV 75/76, PDFs 7pp+1pp. Prior: `FORENSIC_REPORT §6` (grids `536/3365/…`, `BFBFBF w=115`, `gridSpan [1,1,4,8,2]`), `FIELD_MAPPING 2.1-2.4`, `CONFLICT_LOG`, `CHECKBOX_SPEC` (`w:checkBox 0`), `CALCULATION_RULES` (all TBD), `BLOCKER_REGISTER` (B01–B13), `DOMAIN_MODEL`, `DATABASE_SCHEMA_PROPOSAL`, `REPORT_DATA_CONTRACT`, `PRISMA_READINESS`, `PIC_DECISION_GATE`, `FINAL_DATA_DICTIONARY`.

> Priority: `SOURCE ASLI > FORENSIC > DESIGN > ASSUMPTION`. Preserve `SOURCE_TEXT` (`Jawal`, `Compiring`, `SKU`, `BFBFBF`) separate from `canonical`/`normalized`. `115` is `tcW w=115 type=pct` width.

---

## 1. Domain Layering (final provisional)

| Layer | Entities | Nature | Template Source | Final Status |
|---|---|---|---|---|
| **MASTER** | `devices`, `groupings`, `device_groupings` | Reference, slowly changing | T0 Master, T1 Grouping, XLSX 2 sheets, CSV 75/76, PDF 7pp | **READY_WITH_CAVEATS** — structure CONFIRMED; `@@unique` BLOCKED (B10/B11) |
| **REPORT** | `reports`, `report_devices` (snapshot) | Transactional header + immutable snapshot | Cover `REGION I AREA LAMPUNG Periode: … s.d.` + AGENTS §7 | **READY** — `reports` + `report_devices` snapshot (FK+copy) CONFIRMED |
| **OPERATIONAL** | `preventive_schedules` (2.1), `call_activities` (2.2), `device_managements` (2.3), `preventive_inspections` (2.4), `corrective_maintenances` (2.5), `evidences` (2.7) | Per-report, per-device, per-period | T2–T7 | `preventive_schedules` **READY_WITH_CAVEATS** (B01/B02 resolved, dates TBD), `call_activities` **READY_WITH_CAVEATS** (B07 omitted), `device_managements` **BLOCKED** (B04–B06/B12/B13b), `preventive_inspections` **READY** (B08/B09), `corrective_maintenances` **READY_WITH_CAVEATS** (status TBD), `evidences` **READY_WITH_CAVEATS** |
| **EXTERNAL REFERENCE** | `sharepoint_references`, `permit_attachments` | Optional link/attachment | P086 SharePoint URL, Page 25 permit 1pp | `sharepoint_references` **READY** (B13a REFERENCE), `permit_attachments` **READY** |
| **AUDIT / RAW** | `import_logs`, `conflict_records`, `report_files` | Append-only audit + versioning | `DATA_CONFLICT_POLICY` Rules 1–8, AGENTS §17.7/§11.4 | **READY** |

No entity invented from DOCX alone (AGENTS §6). T6 empty rows ≠ records.

---

## 2. Report Snapshot — `reports` + `report_devices` (READY)

**Why:** AGENTS §7 — historical reports reproducible after master changes. Immutable copies.

```
report (1) ──< report_devices (N) >── device (1)   // FK + snapshot copies
```

- `report_devices` stores **both** `device_id` FK (UUID lineage) **and** snapshot copies at `snapshot_at`: `alias_raw`, `alias_normalized` (view S1+S2), `serial_number`, `subscribe_number` (`0000163` STRING), `gsm_number`, `imei_1/2` (`"-"` raw → `null` TBD B04), `location`, `radio_type`, `grouping_channel_raw` (denormalized `Operation 1, Lokal …` verbatim `SKU` per B11).
- Created atomically on `reports` `DRAFT→GENERATED`; scope = `reports.area` (Lampung 13 rows, gap `0000175` not invented). Includes `template_version` hash (6.76MB DOCX) + `report_version` inc (AGENTS §11.4).
- All operational rows (`preventive_schedules`, `call_activities`, `device_managements`, `preventive_inspections`, `corrective_maintenances`, `evidences`) FK to `report_devices` (or `reports`+ alias), not directly to `devices`, binding data to snapshot.

---

## 3. Device Identity (exact STRING, never INTEGER/FLOAT)

| Identifier | Role | Type | Mutable | Unique | Status |
|---|---|---|---|---|---|
| `device_id` | Primary internal | UUID STRING | NO (stable) | **PK READY** | CONFIRMED AGENTS §18 |
| `serial_number` | Business | STRING `^[0-9A-Z]+$` | NO | **NOT_SAFE_TO_UNIQUE — BLOCKED** | Needs dedup scan |
| `subscribe_number` | Business | STRING `^\d{7}$` `0000163` | NO | **BLOCKED B10** (gap) | Never int/float |
| `gsm_number` | Business | STRING `^08…` | YES (SIM swap) | NOT candidate | — |
| `imei_1/2` | Business | STRING `^\d{15}$` nullable or `"-"` raw | NO | NOT unique | B04 TBD |
| `alias` | Mutable business join key | STRING exact | YES | **BLOCKED B10/B11** + spacing | `CONFLICT_LOG` double space/`MDN_ KOORD`/`BTM_ OMM` |

Alias is **not PK**. PK = `device_id`. Normalization only via `ALIAS_MATCHING_RULES` safe S1 trim + S2 collapse; `SKU→SKUD` is Unsafe forbidden (B11).

---

## 4. Exact String Policy — WAJIB STRING

`0000163` → STRING (not 163), `081181279269` → STRING (not float 8.11e11), `864793069120363` → STRING 15 digits >53-bit, `23N07A0001` → STRING. XLSX `openpyxl` read as text, CSV `DictReader` string, DOCX `w:t` string. Keep `"-"` verbatim until B04 decides; never `"-"→0`.

---

## 5. RAW + Canonical Strategy (final provisional)

Three columns where ambiguous: `raw_value` STRING verbatim (never lost) + `parsed_value` nullable typed + `derived_symbol` enum.

| Field | RAW (verbatim) | Canonical Candidate | Rule | Final |
|---|---|---|---|---|
| `subscribe_number` | `"0000163"` | `"0000163"` | NONE | **CONFIRMED** |
| `call.raw_duration` | `"00:37:00"` | `"00:37:00"` + `duration_seconds=2220` | `HH:MM:SS→seconds` | **CONFIRMED raw**, CANDIDATE seconds |
| `dm.wifi_current` | `">" / "664" / "-" / ""` | `raw STRING` + `parsed INTEGER nullable` | `"-"→TBD` | **TBD BLOCKED B04/B05/B06** |
| `dm.wifi_comparison` | `">"` / `"<"` | `GT/LT` | direct map | **BLOCKED B05** |
| `dm.gsm_80pct` | `">"` / `"-"` | `TBD` (boolean or symbol) | quota missing B13b | **BLOCKED** |
| `schedule.planned_next` header | `SOURCE_TEXT="Jawal"` | `canonical_candidate="Jadwal"` INFERRED | typo | **RESOLVED provisional: preserve Jawal** |
| `T4 header` | `SOURCE_TEXT="Compiring"` | `canonical="Comparing"` INFERRED | typo | **RESOLVED provisional: preserve Compiring** |

---

## 6. Inspection Model — T5 2.4 PRIMARY (16×16) — READY

Forensic: R0 `gridSpan [1,1,4,8,2]` h237 `vMerge restart` Software/Hardware/System; R1 `[1,1,2×7]` OS/App/Camera/LCD/Network/Charge/Modulation h1304; R2 `O/N ×7` alternating h225; 13 data rows empty `w:t=0`; `w:checkBox 0` plain cells.

```
preventive_inspection (PK: report_device_id) — READY
├── software
│   ├── operating_system {ok,nok} → InspectionStatus OK|NOK|TBD(null)
│   └── application {ok,nok}
├── hardware
│   ├── camera {ok,nok}
│   ├── lcd {ok,nok}
│   ├── network {ok,nok}
│   └── charge {ok,nok}
└── system
    └── modulation_check {ok,nok}
```

Leaf `OK→"O" N→NOK→"N"` per P077 CONFIRMED. Not `checkbox boolean`. **RESOLVED provisional (B08):** render `O/N` letters, NOK **optional** linkage to `corrective_maintenances` (AGENTS §13, not auto). **RESOLVED provisional (B09):** generator reproduces `tblGrid`/`shd`/`borders`/`font Aptos` per forensic (`BFBFBF` where present).

---

## 7. Corrective Maintenance — `corrective_maintenances` (READY_WITH_CAVEATS)

Fields `no` (TBD ordinal), `date` INPUT, `alias` FK/snapshot, `location` AUTO, `anomaly`/`solution` MANUAL, `status` **TBD BLOCKED** (no values evidenced — keep `STRING`). Template T6 11×7 +10 empty rows = placeholders, not records (0..N transactional only when NOK).

---

## 8. Device Management — `device_managements` (BLOCKED)

Source vs calculated separation final:

| Concept | Field | RAW | Parsed/Derived | Status |
|---|---|---|---|---|
| Source | `last_checked_raw` | `STRING` `"-"/""/"664"?` | date? | **TBD B06** |
| Source | `battery_level_raw` | `"-"/">" / "664"?` | integer % | **TBD B04** |
| Source | `wifi_current_raw` | `"-"/"664"` | integer MB | **TBD** |
| Source | `gsm_current_raw` | `"-"/blank` | integer MB | **TBD** |
| Fetched | `wifi_prev_raw`, `gsm_prev_raw` | numeric string | integer MB | **CANDIDATE B12 DEFER** (history vs workbook) |
| Calculated | `wifi_comparison_raw` → `wifi_comparison` | `">"/"<"/"-"` | `GT/LT/EQ` | **BLOCKED B05** |
| Calculated | `gsm_comparison`, `gsm_80pct_raw` → `is_80pct_exceeded` | `">"/"-"` | boolean/percent | **BLOCKED B05/B13b** (quota `gb` missing, `1024 vs 1000` TBD) |

Keep `raw_*` verbatim; never `"> 664"→664`.

---

## 9. Call Activity — `call_activities` (READY_WITH_CAVEATS)

| Field | RAW | Canonical | Final |
|---|---|---|---|
| `raw_duration` | `HH:MM:SS` `00:00:08`…`01:26:00` | **CONFIRMED** | **READY** |
| `duration_seconds` | — | `parseHHMMSS` CANDIDATE | CANDIDATE |
| `total_hhmmss` / `total_human` | Note P063 `1 Jam 41 Menit 54 Detik` = `01:41:54` | **TBD** CALCULATED vs MANUAL | **TBD** |
| `last_contact` | no column (4 cols) | **TBD** `DATETIME nullable` | **RESOLVED provisional: OMITTED** — not required in Lampung September (`* Hapus jika tidak ada`) per B07 A |
| `subscribe_number` | `0000163` STRING | CONFIRMED AUTO FK | **READY** |
| `note` | `Keterangan tambahan, jika ada:` | MANUAL nullable | **READY** |

---

## 10. Schedule — `preventive_schedules` (READY_WITH_CAVEATS)

Per-device per-report:

| Field | Source | Final |
|---|---|---|
| `device` | alias FK→`report_devices` (13 LAMP) | **READY** |
| `planned_current` | `Jadwal Rencana Periode Berjalan` INPUT | **TBD** (STRING raw + DATE candidate) nullable |
| `realized_current` | `Jadwal Realisasi Periode Berjalan` INPUT | **TBD** nullable |
| `planned_next` | `SOURCE_TEXT="Jawal Rencana Periode Berikutnya"` → `canonical="Jadwal"` INFERRED | **RESOLVED provisional: PRESERVE `Jawal`** verbatim in DOCX; column `planned_next` with comment |
| `description` | `Keterangan` MANUAL | **READY** OPTIONAL |
| `spacer_col_C5` | `BFBFBF` 115 pct | **RESOLVED provisional: SPACER excluded** from schema; generator reproduces per B01 A + `AGENTS §11.6` |

SharePoint `Jadwal PM SIRKOM 2025.xlsx` link (P086) is **REFERENCE only** per B13a A, not imported.

---

## 11. Evidence — `evidences` (READY_WITH_CAVEATS)

**EVIDENCE_REFERENCE** (not bytes): `alias` FK + `battery_ref`/`wlan_ref`/`gsm_ref` `STRING` object key nullable + `*_meta` JSON `{object_key, filename, mime, size, uploaded_by, uploaded_at, thumbnail}` (AGENTS §14). Template embeds 84 `word/media` but per-device mapping not explicit. Mandatory rules **TBD** (§24). Permit `surat izin…pdf` 1pp Page 25 is separate `permit_attachments` (0..1 per report) — optional scan, not form reconstruction.

---

## 12. SharePoint Reference — `sharepoint_references` (READY)

External reference, not primary DB (`DATA_DICTIONARY §I`):

| Field | Candidate | Final |
|---|---|---|
| `url` | `https://pgascom.sharepoint.com/.../Jadwal%20PM%20SIRKOM%202025.xlsx` (GUID `{0A799167-…}`) | **READY** `STRING` |
| `display_name` | `Jadwal dan Realisasi bisa di isi di link sharepoint berikut` | **READY** |
| `source_type` | `REFERENCE/EXTERNAL_SOURCE/IMPORTED` | **RESOLVED provisional: REFERENCE** (B13a A) — TBD `IMPORTED` only if later sample |
| `period` | derived `reports.period_start/end` | **READY** |
| `external_identifier` | doc GUID | CANDIDATE |

GSM 80% quota remains **TBD** (`gsm_quota_gb` missing, `1024 vs 1000` TBD) per B13b DEFER — not in this entity.

---

## 13. Permit — `permit_attachments` (READY)

Optional per-report: `report_id → permit_attachments (0..1 or 0..N)` `{file_key, original_filename, mime PDF/JPG/PNG, size, uploaded_by, uploaded_at, preview_url}`. Store scan in object storage (MinIO/S3), metadata in DB. OCR optional non-blocking.

---

## 14. Relationship Analysis (Logical ERD — final provisional)

```mermaid
erDiagram
    reports ||--o{ report_devices : "1:N snapshot (FK+copy) READY"
    devices ||--o{ report_devices : "N:1 lineage READY"
    devices ||--o{ device_groupings : "1:N if exploded UNKNOWN"
    groupings ||--o{ device_groupings : "1:N UNKNOWN denormalized"
    report_devices ||--o{ preventive_schedules : "1:0..1 READY_WITH_CAVEATS"
    report_devices ||--o{ call_activities : "1:1 READY_WITH_CAVEATS"
    report_devices ||--o{ device_managements : "1:1 BLOCKED"
    report_devices ||--o{ preventive_inspections : "1:1 READY"
    report_devices ||--o{ corrective_maintenances : "1:0..N READY_WITH_CAVEATS"
    reports ||--o{ evidences : "1:N READY_WITH_CAVEATS"
    evidences }o--|| report_devices : "N:1"
    reports ||--o{ permit_attachments : "1:0..1 READY"
    reports ||--o{ sharepoint_references : "1:0..1 READY (REFERENCE)"
    reports ||--o{ import_logs : "1:N READY"
    conflict_records }o--|| import_logs : "N:1 READY"
```

Cardinalities: `reports 1:N report_devices` CONFIRMED; `devices 1:N report_devices` CONFIRMED; `device_groupings` UNKNOWN denormalized; `report_devices 1:1` schedules/call/management/inspection nullable; `corrective_maintenances` 1:0..N only when NOK; `permit` 1:0..1; `sharepoint` 1:0..1 REFERENCE.

---

## 15. Nullability (final provisional)

| Level | Fields | Rule |
|---|---|---|
| **REQUIRED** | `reports.report_id/period_start/end/area/region/template_version`, `devices.device_id/alias/subscribe_number/serial_number`, `report_devices.*_snapshot` + FK, `preventive_inspections` FK | NOT NULL |
| **OPTIONAL** | All T2–T7 operational: `planned_current`, `raw_duration`, `last_checked_raw`, `wifi/gsm_current_raw`, inspection leaves, `anomaly/solution`, evidence refs, `sharepoint_url`, `permit` | NULLABLE |
| **CONDITIONAL** | `calculated_*` (comparisons, `gsm_80pct`, `total`) null until inputs present; `corrective_maintenances` only if NOK | NULLABLE |
| **TBD** | `imei_1/2` `"-"` vs null, `quota_gb`, `last_contact` (now omitted provisional) | `raw STRING` vs `null` pending B04/B13b |

---

## 16. Unique Constraint Candidates (final provisional)

| Field | Status | Evidence |
|---|---|---|
| `devices.device_id` PK | **READY** | UUID |
| `devices.alias` raw | **NOT_SAFE_TO_UNIQUE — BLOCKED** | `CONFLICT_LOG` double space/`MDN_ KOORD`/`BTM_ OMM` — B10/B11 DEFER |
| `devices.subscribe_number` | **BLOCKED B10** | Gap 0000175 |
| `devices.serial_number` | **BLOCKED** | Needs dedup scan |
| `devices.gsm_number` / `imei` | NOT candidate | SIM swap / null |
| `(reports.area, period_start, period_end)` | **READY_WITH_CAVEATS** | Prevent duplicate Lampung range |
| `report_devices(report_id, device_id)` | **READY** | Natural composite |

Business uniques remain **BLOCKED** until B10/B11 resolved + `ALIAS_MATCHING_RULES` exact-match preview shows clean.

---

## 17. Enum Candidates (final provisional)

| Enum | Values | Status |
|---|---|---|
| `InspectionStatus` | `OK`/`NOK` (+ null=TBD) | **READY_WITH_CAVEATS** — `O=OK N=NOK` P077 CONFIRMED |
| `ReportStatus` | `DRAFT/REVIEW/GENERATED/ARCHIVED` | **READY_WITH_CAVEATS** — workflow TBD §24 |
| `ImportConflictStatus` | `UNRESOLVED/RESOLVED` | **READY** |
| `EvidenceType` | `BATTERY/WLAN/GSM/PERMIT` | **READY_WITH_CAVEATS** |
| `ComparisonOperator` | `GT/LT/EQ/UNKNOWN` | **BLOCKED B05** — keep STRING `> <` |
| `GsmQuotaFlag` | `ABOVE_80/BELOW_80/UNKNOWN` | **BLOCKED B13b** |
| `CorrectiveStatus` | `OPEN/IN_PROGRESS/CLOSED/DEFERRED` | **BLOCKED** — no values evidenced |
| `SharePointSourceType` | `REFERENCE/EXTERNAL_SOURCE/IMPORTED` | **RESOLVED provisional: REFERENCE** (B13a) — TBD `IMPORTED` |

Keep blocked as `STRING` check constraint candidate.

---

## 18. Versioning

`template_version` (hash 6.76MB DOCX + `document.xml` 3.39MB) separate from `report_version` inc (AGENTS §11.4). `devices` history via `report_devices` snapshot, not versioned master rows. `report_files {report_id, version, docx_key, pdf_key, template_hash, generated_at}` (AGENTS §10).

---

## 19. Auditability

| Question | Logical Field |
|---|---|
| Source data dari mana? | `reports.template_version`, `import_logs.file_hash`, `conflict_records.source_a/b`, `report_devices.snapshot_*` + `devices.alias_raw` |
| Kapan snapshot? | `reports.created_at/generated_at`, `report_devices.snapshot_at` |
| Template versi berapa? | `reports.template_version` + `report_files.template_hash` |
| Device versi apa? | `report_devices.device_id` + copies at `snapshot_at` |
| Ada conflict? | `conflict_records.status=UNRESOLVED` |
| Siapa/apa hitung calculated? | `*_calculated_by` (`SYSTEM` vs `MANUAL`), `created_by/updated_by/calculated_at` |
| Raw vs canonical? | `*_raw` vs `*_canonical/parsed_value` |

Audit per AGENTS §16/§17.7.

---

## 20. Blockers & Gate (provisional)

**RESOLVED provisional 7:** B01 SPACER, B02 PRESERVE Jawal, B03 PRESERVE Compiring, B07 OMITTED, B08 O/N, B09 REPRODUCE, B13a REFERENCE. **TBD / BLOCKED 6:** B04 `-`, B05 `> <`, B06 `664`, B10 gap, B11 SKU/SKUD, B12 P-1 + B13b quota. See `FINAL_BLOCKER_STATUS.md` & `PRISMA_GO_GATE.md` — PRISMA remains **CONDITIONAL** (see go-gate).
