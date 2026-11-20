# REPORT_DATA_CONTRACT — R-MARS (Generator Input Contract)

**DESIGN-ONLY — NO MIGRATION — NO APPLICATION CODE — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 | Sources: `DATA_DICTIONARY.md`, `DOMAIN_MODEL.md`, `DATABASE_SCHEMA_PROPOSAL.md`, `FORENSIC_REPORT.md` (8 tables), `FIELD_MAPPING_2.1-2.4.md`, `BLOCKER_REGISTER.md` (B01–B13), `CALCULATION_RULES.md`, `AGENTS.md`

> This contract defines the **logical input shape** the DOCX generator will receive. It is not Prisma code, not API spec, not DB DDL. Every field lists `name | type | required | source | description | validation`. Typos `Jawal`/`Compiring` preserved as `SOURCE_TEXT`. Identifiers are STRING exact.

---

## 0. Top-Level Shape (conceptual)

```
report (REPORT_DATA_CONTRACT)
├── metadata
├── devices_snapshot   (report_devices + devices)
├── preventive_schedules   (2.1 T2 14×7)
├── call_activities        (2.2 T3 15×4)
├── device_managements     (2.3 T4 14×10)
├── preventive_inspections (2.4 T5 16×16 PRIMARY)
├── corrective_maintenances (2.5 T6 11×7)
├── evidences              (2.7 T7 14×5)
└── external_references    (sharepoint + permit)
```

Root is **one `reports` row** scoped by `area` (Lampung = 13 aliases) and custom `period_start→period_end`. All per-device arrays are keyed by `report_device_id` / `alias_raw`. Empty template rows do not create entries.

---

## 1. `metadata`

One object per report. Derived fields are generated, not input.

| Name | Type | Required | Source | Description | Validation |
|---|---|---|---|---|---|
| report_id | string UUID | YES | AUTO generated | Internal PK | `isUUID` |
| region | string | YES | AUTO / Cover `REGION I` | Region | `enum: ["REGION I"]` |
| area | string | YES | AUTO / Cover `AREA LAMPUNG` | Area filter; drives device snapshot scope | `enum: ["LAMPUNG","MEDAN","BATAM","DUMAI","PALEMBANG"]` |
| period_start | string date `YYYY-MM-DD` | YES | INPUT | Custom start (AGENTS §4) | `isDate, < period_end` |
| period_end | string date `YYYY-MM-DD` | YES | INPUT | Custom end, e.g. 2026-09-20 | `isDate` |
| period_label | string | YES (derived) | CALCULATED | Human label for cover `Periode: … s.d. …` | `format id-ID "d MMMM yyyy 's.d.' d MMMM yyyy"` |
| contract_number | string | YES | REFERENCE header `061200.PK/HK.02/OMM/2024` | Contract identifier | `regex: ^\d+\.PK\/HK\.\d+\/…$` |
| contract_name | string | NO | REFERENCE | Full job name; TBD stored vs literal | — |
| template_version | string | YES | REFERENCE | Hash/semver of `MONTHLY … September.docx` 6.76MB | `non-empty, hash or semver` |
| report_version | integer | YES | AUTO inc | Generation version of this report | `>=1` |
| status | string enum | YES | AUTO | Workflow state | `enum: ["DRAFT","REVIEW","GENERATED","ARCHIVED"]` CANDIDATE (AGENTS §24 TBD) |
| generated_at | string datetime ISO | NO | AUTO | Null until generated | `isISO8601 or null` |

---

## 2. `devices_snapshot` — `report_devices` (immutable)

Array length = devices in scope (Lampung 13; full 75 if area = all). Each entry pins master at `snapshot_at`.

| Name | Type | Required | Source | Description | Validation |
|---|---|---|---|---|---|
| report_device_id | string UUID | YES | AUTO | Snapshot PK | `isUUID` |
| device_id | string UUID | YES | FK → devices | Lineage to master | `isUUID` |
| alias_raw | string | YES | copy devices.alias | **Exact raw** incl. spaces | `non-empty, preserve exact` |
| alias_normalized | string | YES (view) | ALIAS_MATCHING_RULES S1+S2 | Trim + collapse for matching | `derived` |
| serial_number | string | YES | copy | `23N07A0001` | `regex: ^[0-9A-Z]+$` |
| subscribe_number | string | YES | copy | `0000163` **STRING** leading zeros | `regex: ^\d{7}$`, never cast to int |
| gsm_number | string | NO | copy | `081181279269` STRING | `regex: ^08\d{8,11}$` or null |
| imei_1 | string | NO | copy | 15 digits or `"-"` raw | `regex: ^\d{15}$` or `"-"` or null — canonical TBD B04 |
| imei_2 | string | NO | copy | second slot | same |
| location | string | YES | copy | Device `Lokasi` | `non-empty` |
| radio_type | string | YES | copy | `PNC460 UL/VM580D/...` | `enum` |
| grouping_channel_raw | string | NO | copy device_groupings.channel_raw | `Operation 1, Lokal Lampung, …` | `non-empty if grouping exists` |
| snapshot_at | string datetime | YES | AUTO | When snapshot taken | `isISO8601` |

**Contract rule:** array order follows T0/T2–T7 order (Lampung 13). Gap `0000175` not invented — 13 entries, not 14 (B10).

---

## 3. `preventive_schedules` — 2.1 (T2 14×7)

Array 0..13 entries (one per `report_device_id`), all fields nullable until filled. Empty template ⇒ empty array is valid (no schedules yet).

| Name | Type | Required | Source | Description | Validation | Blocker |
|---|---|---|---|---|---|---|
| report_device_id | string UUID | YES | FK snapshot | Which device | `isUUID` | — |
| planned_current | string date `YYYY-MM-DD` or string | NO | INPUT `Jadwal Rencana Periode Berjalan` | Planned for current period | `isDate or null` — TBD string vs date | — |
| realized_current | string date | NO | INPUT `Jadwal Realisasi Periode Berjalan` | Actual | same | — |
| description | string | NO | MANUAL `Keterangan` | Free text | `max 500 or null` | — |
| planned_next | string date | NO | INPUT `SOURCE_TEXT="Jawal Rencana Periode Berikutnya"` | Next period plan | `isDate or null`; keep `source_text="Jawal"`, `canonical="Jadwal"` INFERRED | **B02** |
| _spacer_col_c5 | — | — | — | T2 C5 `BFBFBF` 115 pct gray spacer | Exclude from contract; **B01** if field → TBD | **B01** |

**Notes:** SharePoint URL is not part of this array; see §9.

---

## 4. `call_activities` — 2.2 (T3 15×4)

One per `report_device_id`. Template is filled example (`00:00:08…01:26:00`); blank is valid.

| Name | Type | Required | Source | Description | Validation | Blocker |
|---|---|---|---|---|---|---|
| report_device_id | string UUID | YES | FK | Device | `isUUID` | — |
| subscribe_number | string | YES | AUTO copy | `0000163` STRING | `^\d{7}$` | — |
| raw_duration | string | NO | INPUT/IMPORTED `Call Duration (Minutes) Periode Saat Ini` | `HH:MM:SS` verbatim | `regex: ^\d{1,3}:\d{2}:\d{2}$` or null | — |
| duration_seconds | integer | NO | CALCULATED candidate | `parseHHMMSS(raw_duration)` | `>=0 or null` | — |
| last_contact | string datetime | NO | TBD | Heading says `Date-Time Last Contact` but no column | **Do not require** — `TBD` | **B07** |
| note | string | NO | MANUAL `Keterangan tambahan` | Free text | `or null` | — |

**Report-level totals (not per device):**

| Name | Type | Required | Source | Description | Validation | Blocker |
|---|---|---|---|---|---|---|
| total_raw | string `HH:MM:SS` + human | NO | TBD CALCULATED? | `Total` row blank + Note P063 `1 Jam 41 Menit 54 Detik` = `01:41:54` candidate | `HH:MM:SS` or null | TBD (CALCULATION_RULES §1) |
| total_seconds | integer | NO | CALCULATED candidate | Sum 13 durations | `>=0 or null` | TBD |

---

## 5. `device_managements` — 2.3 (T4 14×10, ambiguous)

Most complex contract — **RAW + parsed split** per DOMAIN_MODEL §5. All `raw_*` are STRING verbatim; `parsed_*` nullable typed; comparisons derived.

| Name | Type | Required | Source | Description | Validation | Blocker |
|---|---|---|---|---|---|---|
| report_device_id | string UUID | YES | FK | Device | `isUUID` | — |
| last_checked_raw | string | NO | INPUT `Last Checked` part of header `Last Checked Battery Level (%)` | Date or symbol `"-"`/`">"`/`664`? Header conflates two concepts | `string or null` — keep raw verbatim | **B06** alignment |
| battery_level_raw | string | NO | INPUT `Battery Level (%)` | `"-"`, `">"`, numeric string | `string or null` — **do not** collapse `"> 664"` to `664` | **B04** |
| battery_level_parsed | integer 0–100 | NO | CANDIDATE parsed | Numeric battery % | `0-100 or null` — null if raw is `"-"` pending B04 | **B04** |
| wifi_current_raw | string | NO | INPUT/IMPORTED `Wifi Usage (MB)` | MB verbatim | `string or null` | — |
| wifi_current_parsed | number | NO | CANDIDATE | MB numeric | `>=0 or null` | — |
| wifi_prev_raw | string | NO | history P-1 | `Wifi Usage (MB) P-1` | `string or null` | **B12** |
| wifi_comparison_raw | string | NO | CALCULATED `SOURCE_TEXT="Compiring Usage Wifi"` | `">"`/`"<"`/`"-"` verbatim | `enum: [">","<","-",""] or null` | **B03/B05** |
| wifi_comparison | string enum `GT/LT/EQ/UNKNOWN` | NO | CALCULATED candidate | `current vs prev` | `enum` — TBD formula | **B05** |
| gsm_current_raw | string | NO | INPUT `GSM Usage (MB)` | — | `string or null` | — |
| gsm_prev_raw | string | NO | CANDIDATE P-1 | `GSM Usage (MB) P-1` | `string or null` | **B12** |
| gsm_comparison_raw | string | NO | CALCULATED `Compiring Usage GSM` | same | same | **B03/B05** |
| gsm_comparison | string enum | NO | CALCULATED | — | `enum` | **B05** |
| gsm_80pct_raw | string `>`/`<`/`-` | NO | CALCULATED `GSM 80% dari Maximum Quota GB` truncated | Symbol in last column | `string or null` | **B13** quota missing |
| gsm_quota_gb | number | NO | TBD missing | Quota GB | `>0 or null` — **no value in template** | **B13** |
| is_80pct_exceeded | boolean | NO | CALCULATED candidate | `current >= quota*0.8*1024` candidate (1024 vs 1000 TBD) | `boolean or null` | **B13** |

**Contract rule:** generator receives `raw_*` as truth; `parsed_*`/`comparison` are optional derived. If raw is `"-"` or `""`, parsed is `null` until B04 decides (`TBD` = keep raw, canonical null candidate).

---

## 6. `preventive_inspections` — 2.4 PRIMARY (T5 16×16)

One per `report_device_id`. 7 parameters × 2 leaves = 7 enum fields (store `OK/NOK`, render `O/N`).

| Name | Type | Required | Source | Description | Validation | Blocker |
|---|---|---|---|---|---|---|
| report_device_id | string UUID | YES | FK 1:1 | Device | `isUUID` | — |
| software_os | string enum | NO | MANUAL checklist `Software → Operating System → O/N` | `OK`/`NOK`/null (TBD) | `enum: ["OK","NOK"] or null` — store OK/NOK, render O/N per P077 | — |
| software_app | string enum | NO | `Software → Application → O/N` | same | same | — |
| hardware_camera | string enum | NO | `Hardware → Camera → O/N` |  | same | — |
| hardware_lcd | string enum | NO | `Hardware → LCD → O/N` |  | same | — |
| hardware_network | string enum | NO | `Hardware → Network → O/N` |  | same | — |
| hardware_charge | string enum | NO | `Hardware → Charge → O/N` |  | same | — |
| system_modulation | string enum | NO | `System → Modulation Check → O/N` |  | same | — |
| finding_note | string | NO | MANUAL when NOK | Finding when any NOK | `string or null, required if any NOK? TBD` | AGENTS §13 optional linkage |
| evidence_ref | string UUID | NO | FK → evidences nullable | Optional evidence when NOK | `isUUID or null` | — |

**Rendering:** `OK→"O"`, `NOK→"N"` in DOCX O/N cells; alternative `☐/☑` is **B08** TBD — not storage decision.

---

## 7. `corrective_maintenances` — 2.5 (T6 11×7, empty template)

Array 0..N (empty is valid). **Do not** pre-fill 10 empty template rows.

| Name | Type | Required | Source | Description | Validation | Blocker |
|---|---|---|---|---|---|---|
| corrective_id | string UUID | YES | AUTO | PK | `isUUID` | — |
| report_id | string UUID | YES | FK → reports | Scope | `isUUID` | — |
| report_device_id | string UUID | NO | FK → report_devices nullable | Linked device if known | `isUUID or null` | — |
| date | string date | NO | INPUT `Tanggal` |  | `isDate or null` | — |
| alias | string | NO | INPUT `Alias` | Exact if not FK | `string or null` | — |
| location | string | NO | AUTO/INPUT `Lokasi` |  | `string or null` | — |
| anomaly | string | NO | MANUAL `Anomali` | Finding | `string or null` | — |
| solution | string | NO | MANUAL `Solusi` |  | `string or null` | — |
| status | string enum | NO | MANUAL `Status` | **TBD** values not evidenced | `string or null` — do not invent enum | **TBD** |

---

## 8. `evidences` — 2.7 (T7 14×5)

One logical row per `report_device_id` (13 for Lampung), 3 refs per row. Actual files in object storage (MinIO/S3); contract carries references + metadata.

| Name | Type | Required | Source | Description | Validation | Blocker |
|---|---|---|---|---|---|---|
| report_device_id | string UUID | YES | FK | Device | `isUUID` | — |
| battery_ref | string object key | NO | UPLOAD `Evidence Battery` | File key in storage | `string or null` | — |
| wlan_ref | string | NO | UPLOAD `Evidence WLAN Data Usage` |  | `string or null` | — |
| gsm_ref | string | NO | UPLOAD `Evidence GSM Data Usage` |  | `string or null` | — |
| battery_meta | object | NO | AGENTS §14 metadata | `{object_key, filename, mime, size, uploaded_by, uploaded_at, thumbnail}` | `object or null` | TBD mandatory rules |
| wlan_meta | object | NO | — | same | same | — |
| gsm_meta | object | NO | — | same | same | — |

All evidence **OPTIONAL** (template T7 empty placeholders). Mandatory evidence rules **TBD** (AGENTS §24).

---

## 9. `external_references`

### 9a. SharePoint

| Name | Type | Required | Source | Description | Validation | Blocker |
|---|---|---|---|---|---|---|
| url | string URL | NO | REFERENCE P086 | `https://pgascom.sharepoint.com/.../Jadwal%20PM%20SIRKOM%202025.xlsx` | `isURL or null` | — |
| display_name | string | NO | REFERENCE P085 | `Jadwal dan Realisasi bisa di isi di link sharepoint berikut` | `string or null` | — |
| source_type | string enum | NO | TBD | `REFERENCE` vs `EXTERNAL_SOURCE` vs `IMPORTED` if later ingested | `enum or null` | **B13** |
| external_guid | string | NO | URL param `0A799167-…` | Candidate | `isUUID or null` | — |

### 9b. Permit

| Name | Type | Required | Source | Description | Validation |
|---|---|---|---|---|---|
| permit | object or null | NO | UPLOAD attachment Page 25 | Scan PDF/JPG/PNG per AGENTS §15 | `object` with `{object_key, filename, mime: "application/pdf|image/jpeg|image/png", size, uploaded_by, uploaded_at}` or null |

Permit is **optional** supporting document, not operational data. No evidence linkage.

---

## 10. Example (Lampung, single device)

```json
{
  "metadata": {
    "report_id": "r-uuid",
    "region": "REGION I",
    "area": "LAMPUNG",
    "period_start": "2026-08-21",
    "period_end": "2026-09-20",
    "period_label": "21 Agustus s.d. 20 September 2026",
    "contract_number": "061200.PK/HK.02/OMM/2024",
    "template_version": "sha256:abc… (MONTHLY … September.docx)",
    "report_version": 1,
    "status": "DRAFT",
    "generated_at": null
  },
  "devices_snapshot": [
    {
      "report_device_id": "rd-uuid-1",
      "device_id": "d-uuid-1",
      "alias_raw": "(REG 1) LAMP_OMM",
      "serial_number": "23N07A0035",
      "subscribe_number": "0000163",
      "gsm_number": "081181279306",
      "imei_1": "864793069121049",
      "imei_2": "864793069121056",
      "location": "Lampung",
      "radio_type": "PNC460 UL",
      "grouping_channel_raw": "Operation 1, Lokal Lampung"
    }
  ],
  "call_activities": [
    { "report_device_id": "rd-uuid-1", "subscribe_number": "0000163", "raw_duration": "00:00:08", "duration_seconds": 8 }
  ],
  "device_managements": [
    { "report_device_id": "rd-uuid-1", "wifi_current_raw": "-", "wifi_comparison_raw": ">", "gsm_80pct_raw": "<" }
  ],
  "preventive_inspections": [
    { "report_device_id": "rd-uuid-1", "software_os": "OK", "hardware_camera": "NOK", "finding_note": "lens blur" }
  ],
  "evidences": [
    { "report_device_id": "rd-uuid-1", "battery_ref": "s3://rmars/reports/r-uuid/LAMP_OMM-battery.jpg" }
  ],
  "external_references": {
    "sharepoint": { "url": "https://pgascom.sharepoint.com/…/Jadwal%20PM%20SIRKOM%202025.xlsx", "source_type": "REFERENCE" },
    "permit": null
  }
}
```

### Validation Summary

- All identifiers STRING exact, preserve `0000163`. HH:MM:SS `^\d{1,3}:\d{2}:\d{2}$`. Dates `YYYY-MM-DD`. Enums `OK/NOK` nullable.
- RAW `"-"`/`">"`/`<` never coerced to number; parsed ficand is separate nullable.
- Empty template rows ⇒ valid empty arrays (T6) or nullable rows (T2/T4). Gaps (0000175) not filled.

---

## 11. Traceability

Every contract field maps to `DATA_DICTIONARY §A–J`, `FIELD_MAPPING 2.1–2.4` evidence column, `FORENSIC_REPORT §6` grid/tblPr, or `CONFLICT_LOG` conflict. `TBD` fields gated by `BLOCKER_REGISTER` B01–B13.
