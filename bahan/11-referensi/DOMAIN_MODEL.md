# DOMAIN_MODEL — R-MARS

**DESIGN-ONLY — NO MIGRATION — NO APPLICATION CODE — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 | Sources: `DATA_DICTIONARY.md` (Plan D), `FORENSIC_REPORT.md` (T0 76×9, T1 77×4, T2 14×7, T3 15×4, T4 14×10, T5 16×16 PRIMARY, T6 11×7, T7 14×5), `FIELD_MAPPING_2.1-2.4.md`, `CONFLICT_LOG.md`, `CHECKBOX_SPEC.md`, `CALCULATION_RULES.md`, `BLOCKER_REGISTER.md` (B01–B13), `DATA_CONFLICT_POLICY.md`, `ALIAS_MATCHING_RULES.md`, `AGENTS.md`

> Do not resolve TBD by assumption. Do not silent-normalize. Preserve typos `Jawal`/`Compiring` as `SOURCE_TEXT`. All identifiers are STRING exact.

---

## 1. Domain Layering

| Layer | Entities | Nature | Template Source | Evidence |
|---|---|---|---|---|
| **MASTER** | `devices`, `groupings`, `device_groupings` | Reference, slowly changing | T0 Master, T1 Grouping, XLSX 2 sheets, CSV 75/76, PDF 7pp | 75 devices, 76 groupings |
| **REPORT** | `reports`, `report_devices` (snapshot) | Transactional header + immutable snapshot | Cover `REGION I AREA LAMPUNG Periode: … s.d.` + AGENTS §7 | Custom `period_start`→`period_end`; 13 LAMP rows per Section 2 |
| **OPERATIONAL** | `preventive_schedules` (2.1), `call_activities` (2.2), `device_managements` (2.3), `preventive_inspections` (2.4), `corrective_maintenances` (2.5), `evidences` (2.7) | Per-report, per-device, per-period | T2–T7 | T2 blank dates, T3 HH:MM:SS, T4 symbols `-/></<`, T5 O/N, T6 empty 10, T7 13 refs |
| **EXTERNAL REFERENCE** | `sharepoint_references`, `permit_attachments` | Optional link/attachment | P086 SharePoint URL, Page 25/26 permit PDF 1pp | URL only; permit = scanned PDF/JPG per AGENTS §15 |
| **AUDIT / RAW** | `import_logs`, `conflict_records`, `source_snapshots` (raw_value, normalized_value) | Append-only audit | `DATA_CONFLICT_POLICY` Rules 1–8 | Preserves `raw_*` vs `canonical_*`; supports B01–B13 UNRESOLVED |

No entity is created solely because a DOCX table exists — each is justified by MASTER vs REPORT vs OPERATIONAL distinction (AGENTS §6). Empty template rows (T6) do not create records.

---

## 2. Report Snapshot — `reports` + `report_devices`

**Why:** AGENTS §7 — historical reports must remain reproducible after master changes. `report_devices` pins device state at `reports.created_at`.

```
report (1) ──< report_devices (N) >── device (1)
      snapshot fields copied, not just FK
```

- `report_devices` **stores both**:
  - `FK device_id` (UUID, stable PK of `devices`) — for lineage and re-joining to master history.
  - **Snapshot copy** of business identifiers at snapshot time: `alias_raw`, `alias_normalized` (view), `serial_number`, `subscribe_number` (STRING `0000163`), `gsm_number`, `imei_1`, `imei_2`, `location`, `radio_type`, `grouping_channel_raw`. This satisfies §C `grouping.channel_raw` denormalized string as-of report.
- **Rationale:** FK alone would drift when master is corrected (e.g., `MDN_ KOORD` typo fix); snapshot copy guarantees fidelity to generated DOCX. FK enables `CONFLICT_LOG` lineage without rewriting history (Policy Rule 7). Copy is immutable after report generation.
- **Snapshot requirement:** created atomically when `reports` transitions `DRAFT→GENERATED`; includes all devices filtered by `reports.area` (Lampung = 13). Includes `template_version` (hash of `MONTHLY … September.docx` 6.76MB) and `report_version` per `DATABASE_SCHEMA_PROPOSAL`.
- **Relation to operational rows:** `preventive_schedules`, `call_activities`, `device_managements`, `preventive_inspections`, `corrective_maintenances`, `evidences` all FK to `report_devices` (or `reports`+`alias`), not directly to `devices`, to bind data to the snapshot.

---

## 3. Device Identity

| Identifier | Role | Type | Mutable | Unique Candidate | Evidence |
|---|---|---|---|---|---|
| `device_id` | **Primary internal identity** | UUID/CUID string | NO (stable) | PK — **CONFIRMED** | AGENTS §18 recommended stable PK |
| `serial_number` | Business identifier | STRING exact | NO (hardware) | **CANDIDATE** `NOT_SAFE_TO_UNIQUE` until conflicts resolved | `23N07A0001` |
| `subscribe_number` | Business identifier | STRING `^\d{7}$` leading zeros | NO | **CANDIDATE** `NOT_SAFE_TO_UNIQUE` (gap 0000175, see B10) | `0000163` gap |
| `gsm_number` | Business identifier | STRING `^08…` | YES (SIM swap possible) | NOT unique-constrained | `081181279269` |
| `imei_1`, `imei_2` | Business identifier | STRING `^\d{15}$` nullable | NO | NOT unique (VM580D null, PNC360s single) | `-` → null candidate |
| `alias` | **Mutable business identifier / join key** | STRING exact | **YES** (can change, see PDF Note p6/p9 `Tidak tedapat perubahan… Click or tap here`) | **CANDIDATE** `NOT_SAFE_TO_UNIQUE` until B11/SKU + double-space resolved | `(REG 1) LAMP_OMM` — 75 aliases |

**Alias is not PK.** It is the human join key across T2–T7 and groupings, but it is mutable and conflicted (CONFLICT_LOG #1–2: double space, `MDN_ KOORD`). PK remains `device_id`; alias is `UNIQUE CANDIDATE` with status `BLOCKED` (see `DATABASE_SCHEMA_PROPOSAL`). Normalization only via `ALIAS_MATCHING_RULES` safe steps (trim + collapse), not overwrite.

---

## 4. Exact String Policy

**WAJIB STRING** for all identifiers (AGENTS §17.9, `DATA_CONFLICT_POLICY` §6):

| Value | Canonical Type | Forbidden | Reason |
|---|---|---|---|
| `0000163` | `STRING` | `INTEGER` 163 | Leading zero loss; XLSX must be read as text |
| `081181279269` | `STRING` | `FLOAT` 8.11e11 | Float rounding; GSM is identifier not number |
| `864793069120363` | `STRING` | `INTEGER` | 15 digits > 53-bit int precision |
| `23N07A0001` | `STRING` | — | Alphanumeric |

XLSX import must set `data_only` + `number_format="@"` / `openpyxl` string; CSV `DictReader` keeps string; PDF `fitz` text is string. Docx `0000163` in T3 C2 has no numeric type. Keep `"-"` verbatim (not null) until B04 decides.

---

## 5. RAW + Canonical Strategy

For ambiguous T4/T3 values (`-`, `>`, `<`, `664`, `HH:MM:SS`):

| Field | RAW | Canonical Candidate | Normalization Rule | Status |
|---|---|---|---|---|
| `subscribe_number` | `"0000163"` | `"0000163"` | NONE | **CONFIRMED** |
| `call.raw_duration` | `"00:37:00"` | `"00:37:00"` + `duration_seconds=2220` | `HH:MM:SS→seconds` candidate | **CONFIRMED** raw, **CANDIDATE** canonical seconds |
| `dm.wifi_current` raw | `">"` / `"664"` / `"-"` / `""` | `raw_value STRING` + `parsed_value NUMERIC nullable` + `comparison_operator` | `"-"→TBD`, `">"→GREATER` candidate | **TBD** — B04/B05 |
| `dm.wifi_comparison` | `">"` / `"<"` | `GT` / `LT` | Direct map candidate | **TBD** — formula blocked |
| `dm.gsm_80pct` | `">"` / `"-"` | `TBD` (boolean or symbol) | TBD (quota missing) | **TBD** — B13 |
| `schedule.planned_next` header | `SOURCE_TEXT="Jawal"` | `canonical_candidate="Jadwal"` | `INFERRED` typo | **CANDIDATE** |
| `T4 header` | `SOURCE_TEXT="Compiring"` | `canonical="Comparing"` | `INFERRED` | **CANDIDATE** |

Design holds **three columns** where ambiguity exists: `raw_value` (STRING verbatim, never lost), `parsed_value` (nullable typed, e.g. integer MB or seconds), `derived_symbol` (enum `GT/LT/EQ`). If unresolved, `parsed`/`derived` remain `null` and `raw` is truth. Policy Rule 2.

---

## 6. Inspection Model — T5 2.4 Preventive Inspection (PRIMARY, 16×16)

XML forensic: R0 `gridSpan [1,1,4,8,2]` Software/Hardware/System h237 vMerge restart; R1 `[1,1,2×7]` OS/App/Camera/LCD/Network/Charge/Modulation h1304; R2 `O/N ×7` alternating h225; 13 data rows empty (zero `w:t`). `w:checkBox 0`, `w:sym 0` — **plain empty cells**, not controls (CHECKBOX_SPEC).

Canonical hierarchy — **CONFIRMED** by XML, not invented:

```
preventive_inspection (PK: report_device_id)
├── software
│   ├── operating_system {ok, nok}  → inspection_status
│   └── application      {ok, nok}
├── hardware
│   ├── camera           {ok, nok}
│   ├── lcd              {ok, nok}
│   ├── network          {ok, nok}
│   └── charge           {ok, nok}
└── system
    └── modulation_check {ok, nok}
```

- Leaf status domain: `OK | NOK | TBD` (TBD = not yet inspected / null). Storage `OK/NOK`; rendering `O/N` per Note P077 `O = OK, N = NOK`. Do not store `checkbox boolean` — source is letter `O`/`N`, not control.
- Mapping: `O → OK`, `N → NOK` — **CONFIRMED** by P077 evidence, but graphical `☐/☑` alternative is **TBD** (B08). `HEADER O/N` are labels, not state.
- NOK may allow `finding` note + evidence linkage, and **optionally** create `corrective_maintenance` — not auto per AGENTS §13. Linkage is user-triggered.

---

## 7. Corrective Maintenance — `corrective_maintenances`

Fields (DATA_DICTIONARY §H): `no` (TBD ordinal), `date` (INPUT date), `alias` (FK or snapshot string), `location` (AUTO from snapshot), `anomaly` (MANUAL finding), `solution` (MANUAL), `status` (MANUAL enum TBD: `OPEN/CLOSED/DEFERRED` — not evidenced), `note`.

Template T6 has **11×7 header + 10 empty rows** — these are layout placeholders, **not records**. Do not persist 10 empty rows. Records are transactional: one row per NOK finding (or user-created). Nullable until created; `report_id` + `alias` scoping.

---

## 8. Device Management — `device_managements`

Separate **SOURCE VALUES** (INPUT) from **CALCULATED VALUES** (derived):

| Concept | Field | Raw | Parsed | Calculation | Status |
|---|---|---|---|---|---|
| Source | `last_checked` | `STRING`/`"-"`/`blank` | date? | — | **TBD** (header conflates `Last Checked` + `Battery Level (%)`; B06 alignment) |
| Source | `battery_level` | `"-"`/`>`, numeric `664`? | integer % nullable | — | **TBD** — keep raw |
| Source | `wifi_current` | `"-"`/`>`, numeric `664` | integer MB nullable | — | **TBD** |
| Source | `gsm_current` | `"-"`/blank | integer MB nullable | — | **TBD** |
| Fetched | `wifi_prev`, `gsm_prev` | numeric string | integer MB | history lookup previous `report_devices` for same alias | **CANDIDATE** — B12 P-1 source empty |
| Calculated | `wifi_comparison`, `gsm_comparison` | `">"`/`"<"` | `GT/LT` | `current vs prev` candidate (CALCULATION_RULES §2–3) | **TBD** — B05 |
| Calculated | `gsm_quota_threshold` | `">"`/`"-"` | boolean/percent | `current >= quota_gb*1024*0.8` candidate | **TBD** — quota missing (B13) |

Keep `raw_wifi_current`, `raw_gsm_current`, `raw_comparison` plus `parsed_*` and `is_80pct_exceeded` (nullable). Do not collapse `"> 664"` to `664`.

---

## 9. Call Activity — `call_activities`

| Field | Raw Preservation | Canonical Candidate |
|---|---|---|
| `raw_duration` | `HH:MM:SS` string verbatim `00:00:08` … `01:26:00` | **CONFIRMED** source |
| `duration_seconds` | — | **CANDIDATE** `parseHHMMSS(raw)` |
| `total_hhmmss` / `total_human` | Note P063 `1 Jam 41 Menit 54 Detik` = `01:41:54` candidate | **TBD** CALCULATED vs IMPORTED vs MANUAL (B07-adjacent) — keep `raw_total` + `calculated_total_seconds` |
| `last_contact` | no column in T3 (4 cols) | **TBD** — heading says `Date-Time Last Contact` but no column (`SOURCE_AMBIGUITY` B07); do not invent field |
| `subscribe_number` | `0000163` STRING | **CONFIRMED** AUTO FK |
| `note` | `Keterangan tambahan, jika ada:` | MANUAL string nullable |

---

## 10. Schedule — `preventive_schedules`

Separate from `reports` metadata. Per-device, per-report:

| Field | Source | Notes |
|---|---|---|
| `device` | alias FK→`report_devices` | 13 LAMP aliases, T2 |
| `planned_current` | INPUT date/string nullable | All 13 blank in template |
| `realized_current` | INPUT date/string nullable | blank |
| `planned_next` | INPUT date/string nullable | header `SOURCE_TEXT="Jawal"` → `canonical_candidate="Jadwal"` INFERRED, **B02 OPEN** |
| `description` | MANUAL string nullable | `Keterangan` |
| `spacer_col_C5` | TBD gray `BFBFBF` 115 pct | **B01 OPEN** — spacer vs field; proposal excludes unless B01 says field |

Do not silent-correct `Jawal`. Keep `source_text` + `canonical_candidate`.

---

## 11. Evidence — `evidences`

Logical model = **EVIDENCE_REFERENCE**, not storage bytes (AGENTS §10: object storage MinIO/S3; DB stores metadata + object key).

| Field | Logical Type | Evidence |
|---|---|---|
| `alias` | FK string | T7 14×5: No 1–13 + Alias + 3 evidence cols |
| `battery_ref` | `EVIDENCE_REFERENCE` (file key nullable) | `Evidence Battery` cell empty placeholder — image key |
| `wlan_ref` | `EVIDENCE_REFERENCE` | `Evidence WLAN Data | Usage` empty |
| `gsm_ref` | `EVIDENCE_REFERENCE` | `Evidence GSM Data | Usage` empty |
| (future) | `{report_id, device_id, evidence_type, object_key, filename, mime, size, uploaded_by, uploaded_at, thumbnail}` | AGENTS §14 metadata |

Template also embeds 84 `word/media` images (PNG/JPEG 1.2MB+others) — per-device mapping not explicit; treat as header/footer/logos vs evidence placeholders. `word/media` inventory in FORENSIC §0. Storage decision deferred; logical concept is reference.

Mandatory evidence rules = **TBD** (AGENTS §24).

---

## 12. SharePoint Reference — `sharepoint_references`

Not primary DB — external reference (DATA_DICTIONARY §I).

| Field | Candidate | Notes |
|---|---|---|
| `url` | `https://pgascom.sharepoint.com/:x:/r/sites/ROSUMBAGUT398/…/Jadwal%20PM%20SIRKOM%202025.xlsx` | P086 literal |
| `display_name` | `Jadwal dan Realisasi bisa di isi di link sharepoint berikut` | P085 |
| `source_type` | `EXTERNAL_SOURCE` / `REFERENCE` | **TBD** vs `IMPORTED` if later ingested |
| `period` | derived from `reports.period_start/end` | scoping |
| `external_identifier` | TBD (doc GUID `{0A799167-…}` from URL) | candidate |

Classification **REFERENCE/EXTERNAL_SOURCE** — **TBD** whether becomes IMPORTED. **B13 OPEN**.

---

## 13. Permit — `permit_attachments`

Supporting document, not master/operational (AGENTS §15). `surat izin masuk installasi.pdf` 1pp Page 25/26, `Microsoft Word LTSC`, author `Yopi Marjuki`.

- Model as **optional attachment per report**: `report_id → permit_attachments (0..1 or 0..N)` with `file_key`, `original_filename`, `mime (PDF/JPG/PNG)`, `size`, `uploaded_by`, `uploaded_at`, `preview_url`.
- Do not reconstruct form — store scan as binary in object storage, metadata in DB.
- OCR optional only if required; non-blocking per Plan C approval.

---

## 14. Relationship Analysis (Logical ERD)

```mermaid
erDiagram
    reports ||--o{ report_devices : "1:N snapshot (FK + copy)"
    devices ||--o{ report_devices : "N:1 lineage (FK)"
    devices ||--o{ device_groupings : "1:N (if exploded)"
    groupings ||--o{ device_groupings : "1:N (UNKNOWN denormalized)"
    report_devices ||--o{ preventive_schedules : "1:0..1 (per report, per alias)"
    report_devices ||--o{ call_activities : "1:1"
    report_devices ||--o{ device_managements : "1:1"
    report_devices ||--o{ preventive_inspections : "1:1 (7 params × O/N =14 leaves)"
    report_devices ||--o{ corrective_maintenances : "1:0..N (only when NOK)"
    reports ||--o{ evidences : "1:N (per report_devices alias)"
    evidences }o--|| report_devices : "N:1 (evidences.report_device_id)"
    reports ||--o{ permit_attachments : "1:0..1"
    reports ||--o{ sharepoint_references : "1:0..1 (REFERENCE)"
    reports ||--o{ import_logs : "1:N audit"
    conflict_records }o--|| import_logs : "N:1"

    devices {
        string device_id PK
        string alias
        string subscribe_number
        string serial_number
    }
    reports {
        string report_id PK
        date period_start
        date period_end
        string template_version
    }
```

**Cardinalities:**

- `reports 1:N report_devices` — **CONFIRMED** (AGENTS §7).
- `devices 1:N report_devices` — **CONFIRMED** FK + copy.
- `device_groupings` — **UNKNOWN**: source `channel_raw` is single string `Operation 1, Lokal …` comma-separated; tokenized would be `1:N` device→channels, but stored denormalized. Proposal keeps `channel_raw` + optional exploded `groupings` + `device_groupings` junction as **CANDIDATE**.
- `report_devices 1:1` for schedules/call/management/inspection — one row per device per report, nullable until filled (methodically optional).
- `corrective_maintenances` — `1:0..N` only when NOK; not 10 template rows.
- `evidences` — one logical row per `report_devices` with 3 refs; multiple uploads collapse to latest or versioned (AGENTS §14).
- `permit_attachments` — `1:0..1` per report (could be `1:N` if multiple scans, but spec says one per report).
- `sharepoint_references` — `1:0..1` **REFERENCE**, not master.

UNKNOWN marked where evidence insufficient; do not guess.

---

## 15. Nullability

| Level | Fields | Rule | Justification |
|---|---|---|---|
| **REQUIRED** | `reports.report_id`, `period_start/end`, `area`, `region`, `template_version`, `devices.device_id`, `devices.alias`, `devices.subscribe_number`, `devices.serial_number`, `report_devices.*_snapshot` (copies), `preventive_inspections` FK | NOT NULL | Identity + scoping; snapshot copies are required once report exists |
| **OPTIONAL** | All T2–T7 operational data: `planned_current`, `realized_current`, `description`, `raw_duration`, `last_checked`, `battery_level`, `wifi_current`, `gsm_current`, `inspection O/N leaves`, `anomaly/solution`, `evidence refs`, `sharepoint_url`, `permit` | NULLABLE | Template has blanks/symbols; data filled incrementally (AGENTS §21 checklist). Do NOT make all nullable to avoid — REQUIRED set is minimal, rest explicitly optional. |
| **CONDITIONAL** | `calculated_*` (comparisons, `gsm_80pct`, `total`) — nullable until inputs present; `corrective_maintenances` only if NOK | NULLABLE | Depends on `INPUT` presence; `wifi_comparison` null if `wifi_current` or `wifi_prev` is null or `"-"` (B04/B05) |
| **TBD** | `gms_imei_1/2` null vs `"-"`; `T2 C5`; `last_contact`; `quota_gb` | TBD | Preserved as `raw_value` string, canonical `null` decision pending B04/B11 |

Do not make all fields nullable (violates §15 REQUIRED) nor all required (violates template blanks).

---

## 16. Unique Constraint Candidates

| Field | Candidate Unique | Status | Evidence |
|---|---|---|---|
| `devices.device_id` (PK) | **YES** | **CONFIRMED** | Internal UUID |
| `devices.alias` (raw) | **CANDIDATE** | **NOT_SAFE_TO_UNIQUE** — **BLOCKED** B11 + double-space/spacing conflicts | `CONFLICT_LOG` #1–2: `MDN_SECURITY_GLUGUR` double space, `MDN_ KOORD` |
| `devices.subscribe_number` | **CANDIDATE** | **NOT_SAFE_TO_UNIQUE** — **BLOCKED** B10 gap 0000175 | Sequence gap; XLSX/CSV show unique but PDF gap suggests missing device — confirm not duplicate |
| `devices.serial_number` | **CANDIDATE** | **NOT_SAFE_TO_UNIQUE** — needs dedup scan (75 unique in CSV, but verify) | `23N07A0001`… |
| `devices.gsm_number` | NO | NOT candidate | Possible SIM reuse across devices (unconfirmed) |
| `devices.imei_1/2` | NO | — | VM580D null, PNC360s `-` |
| `(reports.area, period_start, period_end)` | **CANDIDATE** | **READY_WITH_CAVEATS** (unique per area-period) | Custom period; enforce to prevent duplicate Lampung report same range |
| `report_devices (report_id, device_id)` | **CANDIDATE** | **READY** | Natural composite — one snapshot per device per report |
| `report_devices (report_id, alias_raw)` | **CANDIDATE** | **CANDIDATE** with caveat (alias mutable) | Prefer `device_id` composite |

All business unique constraints remain **NOT_SAFE_TO_UNIQUE** until B10/B11 RESOLVED and `ALIAS_MATCHING_RULES` exact-match pass is clean. Import must enforce via preview + conflict log before adding constraint (AGENTS §17).

---

## 17. Enum Candidates

| Enum | Values | Status | Evidence |
|---|---|---|---|
| `InspectionStatus` | `OK`, `NOK` (+ `TBD`/null for not inspected) | **CANDIDATE** `READY_WITH_CAVEATS` | P077 `O=OK N=NOK`; storage `OK/NOK`, render `O/N`. `TBD` is null, not enum value. |
| `ComparisonOperator` | `GT` (`>`), `LT` (`<`), `EQ` (`=`), `UNKNOWN` | **CANDIDATE** `BLOCKED` — B05 | Symbols proven, formula not; EQ not observed but logical. |
| `GsmQuotaFlag` | `ABOVE_80`, `BELOW_80`, `UNKNOWN` or `GT/LT` | **TBD** `BLOCKED` — B13 | Header truncated, quota missing. |
| `CorrectiveStatus` | `OPEN`, `IN_PROGRESS`, `CLOSED`, `DEFERRED` | **TBD** `BLOCKED` | Template header `Status` but no values; do not invent. |
| `ReportStatus` | `DRAFT`, `REVIEW`, `GENERATED`, `ARCHIVED` | **CANDIDATE** `READY_WITH_CAVEATS` | AGENTS §14 pipeline; workflow TBD §24. |
| `ImportConflictStatus` | `UNRESOLVED`, `RESOLVED` | **CONFIRMED** | `DATA_CONFLICT_POLICY` |
| `EvidenceType` | `BATTERY`, `WLAN`, `GSM`, `PERMIT` | **CANDIDATE** | AGENTS §14 |

Do not finalize enum for TBD fields; keep as `STRING` + check constraint candidate.

---

## 18. Versioning

- `template_version` — **separate** from `report_version` (AGENTS §11.4). `template_version` pins DOCX file identity (hash/semver of `MONTHLY … September.docx` 6.76MB + `word/document.xml` 3.39MB). Stored on `reports.template_version` + `report_files` artifact. Enables historical fidelity when template changes.
- `report_version` — incrementing generation of a given `reports` row (draft→generated artifacts). Candidate: `reports.report_version` auto-inc + `report_files {report_id, version, docx_key, pdf_key, generated_at}` (AGENTS §10 storage pattern).
- `devices` history is via `report_devices` snapshot, not versioned master rows (master is current; history is report-bound).

---

## 19. Auditability

Every report must answer:

| Question | Logical Field |
|---|---|
| Source data berasal dari mana? | `reports.template_version`, `import_logs.file_hash`, `conflict_records.source_a/b`, `report_devices.snapshot_*` + `devices.alias_raw` |
| Kapan snapshot dibuat? | `reports.created_at`, `reports.generated_at`, `report_devices.snapshot_at` |
| Template versi berapa? | `reports.template_version` (hash) + `report_files.template_hash` |
| Data device versi apa? | `report_devices.device_id` + snapshot copies (`serial_number`, `subscribe_number`, etc.) at `snapshot_at` |
| Apakah ada conflict? | `conflict_records.status=UNRESOLVED` per import/report |
| Siapa/apa yang menghasilkan calculated field? | `device_managements.calculated_by` (`SYSTEM` vs `MANUAL`), `call_activities.total_calculated_by`, audit `created_by`, `updated_by`, `calculated_at` |
| Raw vs canonical? | `*_raw` vs `*_canonical`/`parsed_value` per §5 |

Audit fields per AGENTS §16: `created_at`, `updated_at`, `created_by`, `updated_by` on MASTER/REPORT/OPERATIONAL; plus `import_logs {file_hash, inserted, updated, skipped, failed, conflicts[]}` per AGENTS §17.7.

---

## 20. Blockers & Gate

All B01–B13 remain **OPEN** (`BLOCKER_REGISTER.md`). Most impactful to this model: **B01** (T2 C5), **B04–B06** (T4 `-/> </664` alignment), **B07** (Last Contact), **B08** (O/N rendering + NOK linkage), **B10** (0000175 gap), **B11** (SKU/SKUD), **B12** (P-1 source), **B13** (SharePoint/80% quota). Model above marks affected fields **TBD/CANDIDATE** and gates Prisma accordingly — see `PRISMA_READINESS.md`.
