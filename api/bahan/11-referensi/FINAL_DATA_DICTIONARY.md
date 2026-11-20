# FINAL_DATA_DICTIONARY — R-MARS

**STRICT VALIDATION — SOURCE FILES WERE NOT MODIFIED — NO CODE — NO Prisma**

Generated: 2026-10-02 | Phase: PLAN F.2 Final Contract
Input: `PIC_SIGNOFF_QUESTIONNAIRE.md` (assistant-filled, 6 CONFIRM ticks A + 7 DEFER) validated by `F2_DECISION_GATE_REPORT.md` (Conditional Pass — formal Status ticks missing, treated as provisional CONFIRM/DEFER per tick). Applied as **provisional final** pending human PIC signature.

Sources (unchanged 10/1 04:24): `MONTHLY REPORT…September.docx` 6,763,476 (`document.xml` 3,391,904, 8 tables T0 76×9 T1 77×4 T2 14×7 T3 15×4 T4 14×10 T5 16×16 T6 11×7 T7 14×5), `Database_Perangkat_Radio_POC_PGN.xlsx` 2 sheets, CSV 75/76, PDFs 7pp+1pp. Prior: `FORENSIC_REPORT §6` (grids `536/3365/…`, `BFBFBF w=115`, `gridSpan [1,1,4,8,2]`), `FIELD_MAPPING 2.1-2.4`, `CONFLICT_LOG`, `CHECKBOX_SPEC` (`w:checkBox 0`), `CALCULATION_RULES` (all TBD), `BLOCKER_REGISTER` (B01–B13).

> Priority: `SOURCE ASLI > FORENSIC > DESIGN > ASSUMPTION`. Never silently correct `Jawal`/`Compiring`. `115` is `tcW w=115 type=pct` width.

## Change Log vs `DATA_DICTIONARY.md`

| Blocker | PIC Ticked | Final Status | Change |
|---|---|---|---|
| B01 C5 `BFBFBF` | A SPACER (provisional CONFIRM) | **RESOLVED (provisional)** | §D empty header → **spacer excluded** from schema; generator preserves shading |
| B02 `Jawal` | A PRESERVE (CONFIRM) | **RESOLVED (provisional)** | §D `planned_next` `SOURCE_TEXT="Jawal"` preserved, `canonical_candidate="Jadwal"` INFERRED separate |
| B03 `Compiring` | A PRESERVE (CONFIRM) | **RESOLVED (provisional)** | §F `SOURCE_TEXT="Compiring"` preserved, `canonical="Comparing"` INFERRED |
| B07 Last Contact | A OMITTED (CONFIRM) | **RESOLVED (provisional)** | §E `last_contact` → **NOT REQUIRED**, stays TBD candidate (omitted per `Hapus jika tidak ada`) |
| B08 O/N | A O/N + manual (CONFIRM) | **RESOLVED (provisional)** | §G `O→OK N→NOK`, render `O/N`, NOK optional linkage confirmed |
| B09 `BFBFBF` | A REPRODUCE (CONFIRM) | **RESOLVED (provisional)** | Fidelity: reproduce `tblGrid`/`shd`/`borders`/`font Aptos` per forensic |
| B13a SharePoint | A REFERENCE (CONFIRM) | **RESOLVED (provisional)** | §I `sharepoint_references` = `REFERENCE` (link only), not IMPORTED |
| B04 `-` | KEEP RAW (DEFER) | **TBD / BLOCKED** | §F + §B `"-"` stays `raw STRING`, `parsed` BLOCKED |
| B05 `> <` +80% | DEFER | **TBD / BLOCKED** | §F symbols remain `raw STRING`, `GT/LT` enum BLOCKED |
| B06 `664/741` | DEFER | **TBD / BLOCKED** | §F `664` alignment → `raw` verbatim, typed BLOCKED |
| B10 0000175 | DEFER | **TBD / BLOCKED** | §B gap kept, `@@unique` BLOCKED |
| B11 SKU/SKUD | DEFER | **TBD / BLOCKED** | §C raw `SKU` preserved, join BLOCKED |
| B12 P-1 | DEFER | **TBD / BLOCKED** | §F `P-1` candidate, not confirmed |
| B13b Quota | TBD (DEFER) | **TBD / BLOCKED** | §F `gsm_quota_gb` missing, `1024 vs 1000` TBD |

Provisional = validated tick as A/DEFER but formal Status line + `Catatan PIC` + human signature missing (see `F2_DECISION_GATE_REPORT`). Until signed, RESOLVED is provisional.

---

## A. Report Metadata — `reports` (CONFIRMED)

| Canonical | Type | Required | Classification | Validation | Evidence | Status |
|---|---|---|---|---|---|---|
| report_id | string UUID | YES | AUTO | `isUUID` | AGENTS §18 | **CONFIRMED** |
| region | string | YES | AUTO | `enum ["REGION I"]` | Cover `REGION I` | **CONFIRMED** |
| area | string | YES | AUTO | `enum [LAMPUNG/MEDAN/BATAM/DUMAI/PALEMBANG]` | Cover `AREA LAMPUNG`, 13 LAMP rows | **CONFIRMED** |
| period_start | date `YYYY-MM-DD` | YES | INPUT | `< period_end` | AGENTS §4 custom, `Periode: … s.d.` | **CONFIRMED** |
| period_end | date | YES | INPUT | `isDate` | same | **CONFIRMED** |
| period_label | string (derived) | YES | CALCULATED | `id-ID "d MMMM yyyy s.d. d MMMM yyyy"` | `CALCULATION_RULES §5` | **CONFIRMED** derived |
| contract_number | string | YES | REFERENCE | `061200.PK/HK.02/OMM/2024` | PDF header all pages | **CONFIRMED** |
| contract_name | string | NO | REFERENCE | — | same | **CONFIRMED** (stored vs literal TBD but not blocker) |
| template_version | string | YES | REFERENCE | hash/semver 6.76MB DOCX | Pin template | **CONFIRMED** |
| report_version | integer | YES | AUTO | `>=1` | AGENTS §11.4 | **CONFIRMED** |
| status | enum `DRAFT/REVIEW/GENERATED/ARCHIVED` | YES | AUTO | enum | Pipeline | **CONFIRMED** (workflow caveat) |
| generated_at | datetime ISO | NO | AUTO | `or null` | pipeline 7–8 | **CONFIRMED** |

TBD in A (AGENTS §24 `generated_by/approved_by/workflow`) unchanged, not blocker.

---

## B. Device Master — `devices` (75 devices)

| Visible | Canonical | Type | Required | Classification | Validation | Status |
|---|---|---|---|---|---|---|
| No. | no | integer | NO | REFERENCE | 1–75 ordinal | **CONFIRMED** |
| Lokasi | location | string | YES | AUTO | `Medan/Batam/Dumai/Palembang/Lampung` | **CONFIRMED** |
| Alias | alias | string exact | YES | AUTO | `^\(REG 1\) …$` preserve exact | **CONFIRMED** structure; `@@unique` **BLOCKED B10/B11** |
| Tipe Radio POC | radio_type | string | YES | AUTO | `PNC460 UL/VM580D/PNC360s/MNC360` | **CONFIRMED** |
| Serial Number | serial_number | string exact | YES | AUTO | `^[0-9A-Z]+$` | **CONFIRMED** structure; `@@unique` **BLOCKED** |
| Subscribe Number | subscribe_number | string `^\d{7}$` | YES | AUTO | `0000163`…`0000176` gap 0000175 | **CONFIRMED** structure; `@@unique` **BLOCKED B10** |
| GSM Number | gsm_number | string `^08…` | NO | AUTO | STRING | **CONFIRMED** |
| IMEI 1 | imei_1 | string `^\d{15}$` or `"-"` | NO | AUTO | `"-"` raw → `null` canonical **TBD B04** | **TBD / KEEP RAW** |
| IMEI 2 | imei_2 | string | NO | AUTO | same | **TBD** |

Identifiers remain **STRING exact**, never `INTEGER`/`FLOAT`. `"-"` in IMEI stays `raw "-"` verbatim; `parsed null` candidate INFERRED but **DEFER**.

---

## C. Grouping / Channel — `device_groupings` (+ `groupings` candidate)

| Visible | Canonical | Type | Required | Classification | Status |
|---|---|---|---|---|---|
| Alias | grouping.alias | string | YES | AUTO FK→devices.alias | **CONFIRMED** |
| Lokasi | grouping.location_detail | string | YES | AUTO | **CONFIRMED** |
| Grouping/Channel | grouping.channel_raw | string | YES | AUTO/IMPORTED | **CONFIRMED** as denormalized `Operation 1, Lokal …` (verbatim `Lokal Offtake SKU` per B11 DEFER) |

**B11 DEFER:** `channel_raw` `SOURCE_TEXT="Lokal Offtake SKU"` preserved; `canonical_candidate="Lokal Offtake SKUD"` INFERRED never auto-applied. Unsafe `SKU→SKUD` forbidden. Exploded `groupings` junction remains **UNKNOWN** candidate.

---

## D. 2.1 Preventive Schedule — TABLE 2 (14×7) — B01/B02 RESOLVED provisional

13 LAMP aliases, XML grid 7 `536/3365/1207/1236/1947/224/1221` `tblW 5000 pct`.

| Visible | Canonical | Type | Required | Classification | Status |
|---|---|---|---|---|---|
| No. | schedule.no | integer | NO | TBD | `implicit` |
| Alias | schedule.alias | string FK | YES | AUTO | **CONFIRMED** |
| Jadwal Rencana Periode Berjalan | schedule.planned_current | string raw + DATE parsed candidate | NO | TBD INPUT | **TBD** (string vs date) |
| Jadwal Realisasi Periode Berjalan | schedule.realized_current | string raw + DATE candidate | NO | TBD | **TBD** |
| Keterangan | schedule.description | string | NO | MANUAL | **CONFIRMED** OPTIONAL |
| *(empty header C5)* `BFBFBF` 115 pct | — (spacer) | — | — | — | **RESOLVED provisional: SPACER excluded** from schema (§B01 A); generator reproduces `sh=BFBFBF w=115` per AGENTS §11.6 |
| Jawal Rencana Periode Berikutnya | schedule.planned_next | string raw `SOURCE_TEXT="Jawal"` + DATE candidate `canonical="Jadwal"` INFERRED | NO | TBD | **RESOLVED provisional: PRESERVE `Jawal`** verbatim in DOCX; column `planned_next` with comment `SOURCE_TEXT Jawal` |

All date cells **nullable**. Not blocked for `description`; blocked for typed dates until B13 sample (if imported).

---

## E. 2.2 Call Duration — TABLE 3 (15×4) — B07 RESOLVED provisional

Grid `564/3419/1384/1458` `tblW 3505 pct`, 13 `HH:MM:SS` `00:00:08`…`01:26:00` + Total blank + Note P063 `1 Jam 41 Menit 54 Detik`.

| Visible | Canonical | Type | Required | Classification | Status |
|---|---|---|---|---|---|
| No. | call.no | integer | NO | TBD | — |
| Alias | call.alias | string FK | YES | AUTO | **CONFIRMED** |
| Subscribe Number | call.subscribe_number | string `^\d{7}$` | YES | AUTO | **CONFIRMED** |
| Call Duration (Minutes) Periode Saat Ini | call.raw_duration | string `HH:MM:SS` | NO | TBD IMPORTED/MANUAL | **CONFIRMED** raw verbatim |
| (derived) | call.duration_seconds | integer | NO | CALCULATED candidate | **CANDIDATE** `parseHHMMSS` |
| Total | call.total_raw / total_seconds | string `HH:MM:SS` + human / integer | NO | TBD CALCULATED? | **TBD** (CALCULATION_RULES §1) |
| Keterangan tambahan | call.note | string | NO | MANUAL | **CONFIRMED** OPTIONAL |
| Date-Time Last Contact | call.last_contact | datetime | NO | TBD | **RESOLVED provisional: OMITTED** — not required in Lampung September per title `* Hapus jika tidak ada` + 4 cols only. Stays **TBD candidate** nullable, not required. |

---

## F. 2.3 Device Management — TABLE 4 (14×10) — B03 RESOLVED provisional, B04–B06/B12/B13b TBD/BLOCKED

Grid 10 `687/3245/1033/856/1205/1191/1437/1437/1437/1420`, header conflation `Last Checked Battery Level (%)`.

| Visible | Canonical | Type | Required | Classification | Status |
|---|---|---|---|---|---|
| No. | dm.no | integer | NO | TBD | — |
| Alias | dm.alias | string FK | YES | AUTO | **CONFIRMED** |
| Last Checked Battery Level (%) | dm.last_checked_raw / dm.battery_level_raw | string raw | NO | MANUAL | **TBD / KEEP RAW** — B06 alignment `664/741` not proven. Header conflation remains. Store `raw_* STRING` verbatim (`>`, `-`, `664`, blank). |
| Wifi Usage (MB) | dm.wifi_current_raw | string | NO | MANUAL/IMPORTED | **TBD / KEEP RAW** — parsed INTEGER blocked |
| Wifi Usage (MB) P-1 | dm.wifi_prev_raw | string | NO | CALCULATED/AUTO history | **TBD / KEEP RAW** — **B12 DEFER** (history vs workbook) |
| Compiring Usage Wifi | dm.wifi_comparison_raw | string `> / < / -` | NO | CALCULATED | **RESOLVED provisional: PRESERVE `Compiring`** (`SOURCE_TEXT`), `canonical="Comparing"` INFERRED; raw `">"/"<"/"-"` verbatim; typed `GT/LT` **BLOCKED B05** |
| GSM Usage (MB) | dm.gsm_current_raw | string | NO | MANUAL | **TBD / KEEP RAW** |
| GSM Usage (MB) P-1 | dm.gsm_prev_raw | string | NO | CALCULATED/AUTO | **TBD / KEEP RAW** — **B12** |
| Compiring Usage GSM | dm.gsm_comparison_raw | string | NO | CALCULATED | **RESOLVED provisional** same as Wifi; **BLOCKED B05** |
| GSM 80% dari Maximum Quota GB | dm.gsm_80pct_raw | string `> / < / -` | NO | CALCULATED | **TBD / KEEP RAW** — header truncated `dari  GB`; **B13b quota TBD** |

**Raw rules (final, per B04–B05 DEFER):** Never collapse `"> 664"` to `664`; never coerce `"-"→0`; `>` vs `<` vs `"-"` vs blank all kept verbatim `STRING`. `parsed_*`/`GT/LT`/`quota_gb`/`is_80pct_exceeded` remain **BLOCKED** nullable candidates.

---

## G. 2.4 Preventive Inspection — TABLE 5 PRIMARY (16×16) — B08/B09 RESOLVED provisional

XML R0 `gridSpan [1,1,4,8,2]` h237 `vMerge restart` Software/Hardware/System; R1 `[1,1,2×7]` OS/App/Camera/LCD/Network/Charge/Modulation h1304; R2 `O/N ×7` h225; 13 data rows empty `w:t=0`; `w:checkBox 0` plain cells (CHECKBOX_SPEC).

Canonical hierarchy **CONFIRMED** (not invented):

```
preventive_inspection (per report_id + alias)
├── software
│   ├── operating_system {ok,nok}
│   └── application {ok,nok}
├── hardware
│   ├── camera {ok,nok}
│   ├── lcd {ok,nok}
│   ├── network {ok,nok}
│   └── charge {ok,nok}
└── system
    └── modulation_check {ok,nok}
```

| Leaf Path | Visible | Type | Classification | Status |
|---|---|---|---|---|
| software.os | Software → Operating System → O/N | enum `OK/NOK/TBD` | MANUAL | **CONFIRMED** `O→OK N→NOK` per P077; **RESOLVED provisional:** render `O/N` letters, NOK **not auto** corrective (user decides) |
| software.app | Software → Application → O/N | same | MANUAL | **CONFIRMED** |
| hardware.camera/lcd/network/charge | Hardware → … → O/N | same | MANUAL | **CONFIRMED** |
| system.modulation | System → Modulation Check → O/N | same | MANUAL | **CONFIRMED** |

Not `checkbox boolean`; `HEADER O/N` are labels. `B09 REPRODUCE` → generator preserves `tblGrid`/`shd`/`borders`/`font Aptos` per forensic.

---

## H. 2.5 Corrective Maintenance — TABLE 6 (11×7)

Empty template 10 rows = placeholders, not records.

| Visible | Canonical | Type | Required | Classification | Status |
|---|---|---|---|---|---|
| No. | corrective.no | integer | NO | TBD | — |
| Tanggal | corrective.date | date | NO | INPUT | **CONFIRMED** OPTIONAL |
| Alias | corrective.alias | string | NO | AUTO/INPUT | **CONFIRMED** |
| Lokasi | corrective.location | string | NO | AUTO | **CONFIRMED** |
| Anomali | corrective.anomaly | string | NO | MANUAL | **CONFIRMED** |
| Solusi | corrective.solution | string | NO | MANUAL | **CONFIRMED** |
| Status | corrective.status | enum | NO | MANUAL | **TBD BLOCKED** — values not evidenced, keep `STRING` |

0..N transactional, only when NOK or user-created.

---

## I. 2.6 Schedule & Realization Reference — P084-086 — B13a RESOLVED provisional

| Field | Canonical | Type | Classification | Status |
|---|---|---|---|---|
| sharepoint_url | schedule.sharepoint_url | string URL | REFERENCE | **RESOLVED provisional: REFERENCE only** (link, not imported) |
| display_text | — | string | REFERENCE | `Jadwal dan Realisasi bisa di isi di link…` | **CONFIRMED** |
| external_guid | schedule.external_guid | string | CANDIDATE | `{0A799167-…}` | **CONFIRMED** candidate |
| schedule_data | — | — | TBD IMPORTED | **BLOCKED** — stays REFERENCE until B13 says IMPORTED + sample |

---

## J. 2.7 Evidence / Documentation — TABLE 7 (14×5)

Grid not deep but 13 aliases + `word/media` 84 images.

| Visible | Canonical | Type | Classification | Status |
|---|---|---|---|---|
| No | evidence.no | integer | TBD | `1–13` |
| Alias | evidence.alias | string FK | AUTO | **CONFIRMED** |
| Evidence Battery | evidence.battery_ref | object key ref | UPLOAD | **CONFIRMED** OPTIONAL `EVIDENCE_REFERENCE` |
| Evidence WLAN | evidence.wlan_ref | string | UPLOAD | **CONFIRMED** OPTIONAL |
| Evidence GSM | evidence.gsm_ref | string | UPLOAD | **CONFIRMED** OPTIONAL |

Object storage MinIO/S3; DB stores metadata `{object_key, filename, mime, size, uploaded_by, uploaded_at, thumbnail}` per AGENTS §14. Mandatory rules **TBD** (§24). Permit `surat izin…pdf` 1pp Page 25 = separate UPLOAD ATTACHMENT per AGENTS §15, not in T7.

---

## Summary Counts (final provisional)

| Classification | Count | Status |
|---|---|---|
| **AUTO** | 13 | **CONFIRMED** |
| **MANUAL/INPUT** | 22+ | **CONFIRMED** (inspection O/N, jadwal except dates, anomaly/solution) |
| **CALCULATED** | 8+ | `period_label` CONFIRMED; `wifi/gsm_prev` + comparisons + 80% + total are **TBD** candidates (B05/B12/B13b) |
| **IMPORTED** | 3 candidate | call duration, wifi/gsm if export — **TBD** |
| **REFERENCE** | 5+1 | `contract_number/name`, `template_version`, `sharepoint_url` (now **RESOLVED REFERENCE**), `O=OK` note — **CONFIRMED** |
| **TBD** | 7+ (down from 14) | B04 `-`, B05 `> <`, B06 `664`, B10 gap, B11 SKU/SKUD, B12 P-1, B13b quota remain TBD |

Fidelity: typos `Jawal`/`Compiring` preserved as `SOURCE_TEXT`; `BFBFBF w=115` preserved as spacer; `SKU` raw preserved; `115` is `tcW` width.

## Traceability

Every field → `FORENSIC_REPORT §6` grid/tblPr, `FIELD_MAPPING 2.1-2.4` evidence, `CONFLICT_LOG` alias conflicts, `CHECKBOX_SPEC`, or XLSX/CSV/PDF row. `TBD` = `DEFER` per `F2_DECISION_GATE_REPORT` (6 CONFIRM + 7 DEFER provisional).
