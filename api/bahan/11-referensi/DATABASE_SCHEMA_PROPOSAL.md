# DATABASE_SCHEMA_PROPOSAL — R-MARS

**DESIGN-ONLY — NO PRISMA SCHEMA — NO MIGRATION — NO APPLICATION CODE — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 | Sources: `DATA_DICTIONARY.md`, `DOMAIN_MODEL.md`, `FORENSIC_REPORT.md` (T0 76×9, T1 77×4, T2 14×7, T3 15×4, T4 14×10, T5 16×16, T6 11×7, T7 14×5), `FIELD_MAPPING_2.1-2.4.md`, `BLOCKER_REGISTER.md` (B01–B13), `CONFLICT_LOG.md`, `CHECKBOX_SPEC.md`, `CALCULATION_RULES.md`, `DATA_CONFLICT_POLICY.md`, `ALIAS_MATCHING_RULES.md`

> Proposal only. JANG menghasilkan Prisma code. Semua identifier STRING exact. TBD tidak di-resolve oleh asumsi.

---

## 0. Conventions

- **PK** `device_id`/`report_id` UUID/CUID STRING stable (`AGENTS §18`). No integer PK for identifiers.
- **Exact string**: `subscribe_number` `0000163`, `gsm_number` `08118…`, `imei_*` 15 digits, `serial_number` `23N07A0001` — all STRING.
- **RAW + canonical**: ambiguous symbols `-/></<`/`664` keep `raw_* STRING` + `parsed_*` nullable typed + `derived_*` enum where needed (DOMAIN_MODEL §5). B04/B05/B06 BLOCKED.
- **Snapshot**: `report_devices` pins copies + `device_id` FK (DOMAIN_MODEL §2).
- **Nullability**: REQUIRED vs OPTIONAL vs CONDITIONAL vs TBD (DOMAIN_MODEL §15). Do not make all nullable nor all required.
- **Unique**: `NOT_SAFE_TO_UNIQUE` until B10/B11 resolved (DOMAIN_MODEL §16).
- **Enums**: candidate, not final where TBD (DOMAIN_MODEL §17).
- **Timestamps**: `created_at`, `updated_at` (UTC) + `created_by` optional; `AGENTS §16` audit.

Indexes: `alias` exact + `alias_normalized` view for matching; `subscribe_number` lookup; `reports(area, period_start, period_end)`; `report_devices(report_id, device_id)`.

---

## 1. `devices` — MASTER

**Purpose:** Current master of 75 devices (Medan 30, Batam 12, Dumai 10, Palembang 10, Lampung 13). Source: XLSX A1:I80 + CSV 75 + T0 76×9 + PDF 7pp.

| Field | Type Candidate | Nullable | PK/FK | Unique Candidate | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| device_id | STRING UUID | NO | PK | **YES** | Generated | Stable internal identity | CONFIRMED |
| alias | STRING | NO | — | CANDIDATE **BLOCKED** | XLSX/CSV/T0 col Alias | Exact incl. spaces; normalized view `alias_normalized` per ALIAS_MATCHING_RULES S1+S2 | CANDIDATE |
| alias_raw | STRING | NO | — | — | Same as alias (stored raw) | Keep verbatim; `alias` is raw | CONFIRMED |
| location | STRING | NO | — | — | XLSX Lokasi | `Medan/Batam/Dumai/Palembang/Lampung` | CONFIRMED |
| radio_type | STRING | NO | — | — | Tipe Radio POC | `PNC460 UL/VM580D/PNC360s/MNC360` | CONFIRMED |
| serial_number | STRING | NO | — | CANDIDATE **BLOCKED** | SN | `23N07A0001` exact | CANDIDATE |
| subscribe_number | STRING `^\d{7}$` | NO | — | CANDIDATE **BLOCKED** B10 | Subscribe Number | `0000163` gap 0000175 | CANDIDATE |
| gsm_number | STRING `^08…` | YES (nullable) | — | NO | GSM Number | `081181279269`; string | CONFIRMED |
| imei_1 | STRING `^\d{15}$` | YES | — | NO | IMEI 1 | `8647…` or `"-"` raw → `null` canonical TBD B04 | TBD |
| imei_2 | STRING `^\d{15}$` | YES | — | NO | IMEI 2 | `-` for VM580D/PNC360s single | TBD |
| created_at | DATETIME | NO | — | — | System | Audit | CONFIRMED |
| updated_at | DATETIME | NO | — | — | System | Audit | CONFIRMED |

**Indexes:** `alias` (exact), `subscribe_number`, `serial_number`. **Unique BLOCKED** until B10/B11 RESOLVED. **Enum TBD:** none. **Blockers:** B10 gap, B11 SKU/SKUD indirectly.

---

## 2. `groupings` + `device_groupings` — MASTER

**Purpose:** Grouping/Channel per device. Source: grouping CSV 76 + XLSX sheet2 75 + T1 77×4 + PDF pp7-9. Denormalized `channel_raw` string comma-separated.

### 2a. `groupings` (candidate normalized)

| Field | Type Candidate | Nullable | PK/FK | Unique | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| grouping_id | STRING UUID | NO | PK | YES | Generated | Only if exploded | CANDIDATE |
| channel_token | STRING | NO | — | CANDIDATE | Parsed from `channel_raw` | e.g. `Operation 1`, `Lokal Medan` | CANDIDATE |

Status **CANDIDATE/UNKNOWN** — evidence shows `channel_raw` denormalized; whether to normalize is TBD (DATA_DICTIONARY §C).

### 2b. `device_groupings` (actual proposal: keep denormalized + optional junction)

| Field | Type Candidate | Nullable | PK/FK | Unique | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| device_id | STRING UUID | NO | FK → devices | — | Alias FK | Exact match via `alias` then FK | CONFIRMED if normalized; else denormalized |
| grouping_id | STRING UUID | NO | FK → groupings | — | — | Only if 2a exists | CANDIDATE |
| channel_raw | STRING | NO | — | — | Grouping/Channel col | `Operation 1, Lokal Lampung, Lokal Offtake Sutami` full string; **keep as primary** | CONFIRMED |
| location_detail | STRING | NO | — | — | Lokasi col grouping | `Kantor PGN Glugur` granular | CONFIRMED |

**Proposal:** store `channel_raw` + `location_detail` on `device_groupings` (or denormalized on `devices` as `grouping_channel_raw` + snapshot to `report_devices`). Junction `groupings` is **CANDIDATE UNKNOWN**.

---

## 3. `reports` — REPORT header

**Purpose:** One row per custom period per area. AGENTS §4 `period_start/end` dates; §7 snapshot.

| Field | Type Candidate | Nullable | PK/FK | Unique | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| report_id | STRING UUID | NO | PK | YES | Generated |  | CONFIRMED |
| region | STRING | NO | — | — | Cover `REGION I` | Enum `REGION I` | CONFIRMED |
| area | STRING | NO | — | — | `AREA LAMPUNG` | `LAMPUNG/MEDAN/…` Filter scope 13 rows | CONFIRMED |
| period_start | DATE | NO | — | — | Periode: … s.d. | Custom, e.g. 21 Aug 2026; `start<end` | CONFIRMED |
| period_end | DATE | NO | — | — | Periode |  | CONFIRMED |
| period_label | STRING | NO (derived) | — | — | CALCULATED | `d MMMM yyyy s.d. d MMMM yyyy` id-ID — not stored, derived (CALCULATION_RULES §5) | CONFIRMED derived |
| contract_number | STRING | NO | — | — | Header `061200.PK/HK.02/OMM/2024` | REFERENCE | CONFIRMED |
| contract_name | STRING | YES | — | — | Same header | TBD stored vs template literal | TBD |
| template_version | STRING | NO | — | — | File hash of `MONTHLY … September.docx` | Pin DOCX 6.76MB | CONFIRMED |
| report_version | INTEGER | NO | — | — | Auto-inc per report | Separate from template_version | CONFIRMED |
| status | ENUM `DRAFT/REVIEW/GENERATED/ARCHIVED` | NO | — | — | Workflow | CANDIDATE; TBD §24 | CANDIDATE |
| generated_at | DATETIME | YES | — | — | System | Null until generated | CONFIRMED |
| created_at | DATETIME | NO | — | — | System | Audit | CONFIRMED |
| updated_at | DATETIME | NO | — | — | System | Audit | CONFIRMED |

**Unique candidate:** `(area, period_start, period_end)` — **READY_WITH_CAVEATS** (prevent duplicate Lampung same range). **Indexes:** `(area, period_start)`.

---

## 4. `report_devices` — REPORT snapshot (immutable)

**Purpose:** Pin device state at report creation. See DOMAIN_MODEL §2.

| Field | Type Candidate | Nullable | PK/FK | Unique | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| report_device_id | STRING UUID | NO | PK | YES | Generated |  | CONFIRMED |
| report_id | STRING UUID | NO | FK → reports | — | — |  | CONFIRMED |
| device_id | STRING UUID | NO | FK → devices | — | Lineage | Not alone snapshot; plus copies | CONFIRMED |
| snapshot_at | DATETIME | NO | — | — | System | When snapshot taken | CONFIRMED |
| alias_raw | STRING | NO | — | — | Copy of devices.alias exact | Immutable | CONFIRMED |
| alias_normalized | STRING | NO | — | — | View S1+S2 | For matching only | CONFIRMED view |
| serial_number | STRING | NO | — | — | Copy |  | CONFIRMED |
| subscribe_number | STRING | NO | — | — | Copy | `0000163` | CONFIRMED |
| gsm_number | STRING | YES | — | — | Copy |  | CONFIRMED |
| imei_1 | STRING | YES | — | — | Copy | Raw `"-"` preserved? Keep raw copy | TBD (B04) |
| imei_2 | STRING | YES | — | — | Copy |  | TBD |
| location | STRING | NO | — | — | Copy |  | CONFIRMED |
| radio_type | STRING | NO | — | — | Copy |  | CONFIRMED |
| grouping_channel_raw | STRING | YES | — | — | Copy from device_groupings.channel_raw | Denormalized as-of report | CONFIRMED |

**Unique:** `(report_id, device_id)` — **READY**; `(report_id, alias_raw)` candidate but alias mutable. **Immutable** after `GENERATED`.

---

## 5. `preventive_schedules` — OPERATIONAL 2.1 (T2 14×7)

**Purpose:** Per-device schedule per report. All 13 data rows blank in template; SharePoint link P086 is reference.

| Field | Type Candidate | Nullable | PK/FK | Unique | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| schedule_id | STRING UUID | NO | PK | YES | Generated |  | CONFIRMED |
| report_device_id | STRING UUID | NO | FK → report_devices | — | Alias via snapshot | Prefer FK to snapshot, not `reports` alone | CONFIRMED |
| planned_current | DATE or STRING | YES | — | — | `Jadwal Rencana Periode Berjalan` | Blank → nullable; date if PIC confirms | TBD → INPUT |
| realized_current | DATE or STRING | YES | — | — | `Jadwal Realisasi Periode Berjalan` | blank | TBD |
| description | STRING | YES | — | — | `Keterangan` | free text | CONFIRMED OPTIONAL |
| planned_next | DATE or STRING | YES | — | — | `SOURCE_TEXT="Jawal Rencana Periode Berikutnya"` | Keep `source_text` + `canonical_candidate="Jadwal"` INFERRED | CANDIDATE (B02) |
| spacer_col_c5 | — | — | — | — | T2 C5 `BFBFBF` 115 pct | **B01 OPEN** — proposal EXCLUDES unless blocker says field | TBD |
| created_at | DATETIME | NO | — | — | System |  | CONFIRMED |

**Blockers:** B01 (C5), B02 (Jawal), B13 (SharePoint if imported).

---

## 6. `call_activities` — OPERATIONAL 2.2 (T3 15×4)

| Field | Type Candidate | Nullable | PK/FK | Unique | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| call_activity_id | STRING UUID | NO | PK | YES | Generated |  | CONFIRMED |
| report_device_id | STRING UUID | NO | FK → report_devices | — | Alias FK |  | CONFIRMED |
| subscribe_number_raw | STRING `^\d{7}$` | NO | — | — | Copy from snapshot (redundant but keeps T3 fidelity) | `0000163` exact | CONFIRMED |
| raw_duration | STRING `HH:MM:SS` | YES | — | — | `Call Duration (Minutes) Periode Saat Ini` | `00:00:08`…`01:26:00`; keep raw | CONFIRMED |
| duration_seconds | INTEGER | YES | — | — | CALCULATED candidate | `parseHHMMSS(raw)` | CANDIDATE |
| total_raw | STRING `HH:MM:SS` | YES | — | — | Row `Total` blank + Note P063 human | Keep raw human `1 Jam 41 Menit…` | TBD |
| total_seconds | INTEGER | YES | — | — | CALCULATED candidate | Sum of 13 durations vs note | TBD (B07-adjacent) |
| last_contact | DATETIME | YES | — | — | Heading only, no column | **B07 OPEN** — heading says `Date-Time Last Contact` but no col; do not add until confirmed | TBD BLOCKED |
| note | STRING | YES | — | — | `Keterangan tambahan, jika ada:` | blank | CONFIRMED OPTIONAL |

**Blocker:** B07, total CALCULATED vs MANUAL TBD (CALCULATION_RULES §1).

---

## 7. `device_managements` — OPERATIONAL 2.3 (T4 14×10, ambiguous)

**Purpose:** Source values (INPUT) vs CALCULATED (comparisons, 80%). Keep RAW verbatim per DOMAIN_MODEL §5.

| Field | Type Candidate | Nullable | PK/FK | Unique | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| device_management_id | STRING UUID | NO | PK | YES | Generated |  | CONFIRMED |
| report_device_id | STRING UUID | NO | FK → report_devices | — | Alias |  | CONFIRMED |
| last_checked_raw | STRING | YES | — | — | `Last Checked Battery Level (%)` col | Header conflates `Last Checked` + `Battery`; B06 alignment | TBD |
| battery_level_raw | STRING | YES | — | — | Same col | `"-"`/`">"`/`664` mixed | TBD |
| battery_level_parsed | INTEGER (0-100) | YES | — | — | Candidate parsed | Null if raw is `"-"` per B04 | TBD BLOCKED B04 |
| wifi_current_raw | STRING | YES | — | — | `Wifi Usage (MB)` | MB string nullable | TBD |
| wifi_current_parsed | INTEGER/DECIMAL | YES | — | — | Candidate | — | TBD |
| wifi_prev_raw | STRING | YES | — | — | `Wifi Usage (MB) P-1` | History lookup prev report | CANDIDATE B12 |
| wifi_prev_parsed | INTEGER | YES | — | — | Candidate | — | CANDIDATE |
| wifi_comparison_raw | STRING `>`/`<` | YES | — | — | `SOURCE_TEXT="Compiring Usage Wifi"` | Keep `Compiring` raw | TBD B03/B05 |
| wifi_comparison | ENUM `GT/LT/EQ/UNKNOWN` | YES | — | — | CALCULATED candidate | `current vs prev` — B05 | TBD BLOCKED |
| gsm_current_raw | STRING | YES | — | — | `GSM Usage (MB)` | — | TBD |
| gsm_prev_raw | STRING | YES | — | — | `GSM Usage (MB) P-1` | B12 | TBD |
| gsm_comparison_raw | STRING | YES | — | — | `Compiring Usage GSM` | B03 typo | TBD |
| gsm_comparison | ENUM | YES | — | — | CALCULATED | B05 | TBD |
| gsm_80pct_raw | STRING `>`/`<`/`-` | YES | — | — | `GSM 80% dari Maximum Quota GB` truncated | B13 quota missing | TBD BLOCKED |
| gsm_quota_gb | DECIMAL | YES | — | — | Missing in template | Header ` dari  GB` no value | TBD B13 |
| is_80pct_exceeded | BOOLEAN | YES | — | — | CALCULATED candidate | `current >= quota*0.8*1024` candidate; 1024 vs 1000 TBD | TBD |

All `*_raw` are **OPTIONAL** STRING; `*_parsed`/`*_comparison` are **CONDITIONAL** nullable until B04–B06/B12/B13 resolved. Do not collapse `"> 664"` to `664`.

---

## 8. `preventive_inspections` — OPERATIONAL 2.4 PRIMARY (T5 16×16)

| Field | Type Candidate | Nullable | PK/FK | Unique | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| inspection_id | STRING UUID | NO | PK | YES | Generated |  | CONFIRMED |
| report_device_id | STRING UUID | NO | FK → report_devices (1:1) | — | Alias | One row per device per report | CONFIRMED |
| software_os | ENUM `OK/NOK/TBD` | YES | — | — | Software→OS O/N | Store `OK/NOK`, render `O/N` P077; `TBD`=null/not inspected | CANDIDATE READY_WITH_CAVEATS |
| software_app | ENUM | YES | — | — | Application O/N | same | same |
| hardware_camera | ENUM | YES | — | — | Camera O/N |  | same |
| hardware_lcd | ENUM | YES | — | — | LCD O/N |  | same |
| hardware_network | ENUM | YES | — | — | Network O/N |  | same |
| hardware_charge | ENUM | YES | — | — | Charge O/N |  | same |
| system_modulation | ENUM | YES | — | — | Modulation Check O/N |  | same |
| finding_note | STRING | YES | — | — | Optional when NOK (AGENTS §13) | — | CONFIRMED OPTIONAL |
| evidence_ref | FK nullable | YES | FK → evidences | — | Optional link when NOK | — | CANDIDATE |

Alternative normalized: 7 rows per device or 14 boolean columns — proposal uses **7 enum columns** (one per parameter) with `OK/NOK/null`. Keep `O→OK N→NOK` mapping **CONFIRMED** by P077; graphical ☐/☑ is **B08 TBD** rendering choice, not storage. **Blockers:** B08 (render + NOK→corrective auto?), B09 shading (fidelity).

---

## 9. `corrective_maintenances` — OPERATIONAL 2.5 (T6 11×7, empty)

| Field | Type Candidate | Nullable | PK/FK | Unique | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| corrective_id | STRING UUID | NO | PK | YES | Generated |  | CONFIRMED |
| report_id | STRING UUID | NO | FK → reports | — | — | Scoped to report | CONFIRMED |
| report_device_id | STRING UUID | YES | FK → report_devices nullable | — | Alias+Location | Alias may be free-text if device not in master | CONFIRMED OPTIONAL FK |
| date | DATE | YES | — | — | `Tanggal` | INPUT | CONFIRMED OPTIONAL |
| alias | STRING | YES | — | — | `Alias` | Exact if linked | CONFIRMED OPTIONAL |
| location | STRING | YES | — | — | `Lokasi` | AUTO from snapshot if FK | CONFIRMED OPTIONAL |
| anomaly | STRING | YES | — | — | `Anomali` | MANUAL finding | CONFIRMED OPTIONAL |
| solution | STRING | YES | — | — | `Solusi` | MANUAL | CONFIRMED OPTIONAL |
| status | ENUM | YES | — | — | `Status` | **TBD** values not evidenced | TBD BLOCKED |
| created_at | DATETIME | NO | — | — | System |  | CONFIRMED |

Do not seed 10 rows from empty template; rows are 0..N transactional only when finding exists.

---

## 10. `evidences` — OPERATIONAL 2.7 (T7 14×5 + word/media 84)

Logical `EVIDENCE_REFERENCE`, not bytes (AGENTS §10 MinIO/S3).

| Field | Type Candidate | Nullable | PK/FK | Unique | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| evidence_id | STRING UUID | NO | PK | YES | Generated |  | CONFIRMED |
| report_device_id | STRING UUID | NO | FK → report_devices | — | Alias per T7 row 1–13 | One logical row per device per report | CONFIRMED |
| battery_ref | STRING (object key) | YES | — | — | `Evidence Battery` | File key nullable | CONFIRMED OPTIONAL |
| wlan_ref | STRING | YES | — | — | `Evidence WLAN Data Usage` |  | CONFIRMED OPTIONAL |
| gsm_ref | STRING | YES | — | — | `Evidence GSM Data Usage` |  | CONFIRMED OPTIONAL |
| battery_meta | JSON | YES | — | — | AGENTS §14 | `{object_key, filename, mime, size, uploaded_by, uploaded_at, thumbnail}` | CANDIDATE |
| wlan_meta | JSON | YES | — | — | — | same | CANDIDATE |
| gsm_meta | JSON | YES | — | — | — | same | CANDIDATE |

Mandatory rules **TBD** (AGENTS §24). Template T7 empty placeholders → all OPTIONAL.

---

## 11. `sharepoint_references` — EXTERNAL REFERENCE (P084-086)

| Field | Type Candidate | Nullable | PK/FK | Unique | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| ref_id | STRING UUID | NO | PK | YES | Generated |  | CONFIRMED |
| report_id | STRING UUID | NO | FK → reports | — | P086 | 1:0..1 per report | CONFIRMED |
| url | STRING URL | NO | — | — | `https://pgascom.sharepoint.com/…/Jadwal%20PM%20SIRKOM%202025.xlsx` | REFERENCE | CONFIRMED |
| display_name | STRING | NO | — | — | `Jadwal dan Realisasi bisa di isi di link sharepoint berikut` |  | CONFIRMED |
| source_type | ENUM `REFERENCE/EXTERNAL_SOURCE/IMPORTED` | NO | — | — | — | **TBD** IMPORTED if later ingested — B13 | TBD |
| external_guid | STRING | YES | — | — | URL param `{0A799167-…}` | Candidate | CANDIDATE |
| created_at | DATETIME | NO | — | — | System |  | CONFIRMED |

**B13 OPEN** — schema vs import decision.

---

## 12. `permit_attachments` — EXTERNAL REFERENCE (permit 1pp Page 25/26)

| Field | Type Candidate | Nullable | PK/FK | Unique | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| permit_id | STRING UUID | NO | PK | YES | Generated |  | CONFIRMED |
| report_id | STRING UUID | NO | FK → reports | — | Page 25 attachment | 1:0..1 (or 0..N if multi-scan) | CONFIRMED |
| object_key | STRING | NO | — | — | Object storage | MinIO/S3 key | CONFIRMED |
| original_filename | STRING | NO | — | — | Upload | Preserve | CONFIRMED |
| mime_type | STRING | NO | — | — | PDF/JPG/PNG | Validate | CONFIRMED |
| file_size | INTEGER | NO | — | — | System |  | CONFIRMED |
| uploaded_by | STRING | YES | — | — | Audit |  | CONFIRMED |
| uploaded_at | DATETIME | NO | — | — | System |  | CONFIRMED |

Not reconstructed form (AGENTS §15).

---

## 13. `import_logs` + `conflict_records` — AUDIT / RAW

| Field | Type Candidate | Nullable | PK/FK | Unique | Source | Notes | Status |
|---|---|---|---|---|---|---|---|
| import_log_id | STRING UUID | NO | PK | YES | Generated |  | CONFIRMED |
| report_id | STRING UUID | YES | FK → reports nullable | — | Import scope | Null for master import | CONFIRMED |
| file_name | STRING | NO | — | — | Upload |  | CONFIRMED |
| file_hash | STRING | NO | — | — | SHA256 |  | CONFIRMED |
| inserted | INTEGER | NO | — | — | Summary | AGENTS §17.7 | CONFIRMED |
| updated | INTEGER | NO | — | — | — |  | CONFIRMED |
| skipped | INTEGER | NO | — | — | — |  | CONFIRMED |
| failed | INTEGER | NO | — | — | — | + row errors | CONFIRMED |
| created_at | DATETIME | NO | — | — | System |  | CONFIRMED |
| conflict_records (child) | — | — | FK → import_logs | — | DATA_CONFLICT_POLICY | `{field, value_a, source_a, value_b, source_b, normalized_match, status UNRESOLVED/RESOLVED, decided_by, decided_at}` | CONFIRMED |

Supports Policy Rules 1–8.

---

## 14. Versioning & Audit (cross-entity)

- `template_version` (STRING hash) on `reports` + `report_files {report_id, version, docx_key, pdf_key, template_hash, generated_at}` — AGENTS §11.4. Separate from `report_version` auto-inc.
- `devices` history via `report_devices` snapshot, not versioned master rows.
- Audit `created_at/updated_at/created_by/updated_by/calculated_by/calculated_at` on REPORT/OPERATIONAL where calculated.

---

## 15. Readiness Summary (no Prisma code)

All business unique constraints **NOT_SAFE_TO_UNIQUE** until B10/B11 RESOLVED (see `PRISMA_READINESS.md`). TBD fields keep `raw_*` STRING; canonical typed columns nullable. Design preserves typos `Jawal`/`Compiring` as `SOURCE_TEXT`.
