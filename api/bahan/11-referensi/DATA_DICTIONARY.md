# DATA_DICTIONARY — R-MARS

**READ-ONLY FORENSIC ANALYSIS — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 | Sources: `FORENSIC_REPORT.md`, `FIELD_MAPPING_2.1-2.4.md`, `CONFLICT_LOG.md`, `CHECKBOX_SPEC.md` + `MONTHLY REPORT REGION I AREA LAMPUNG September.docx` (Tables 0–7), `Database_Perangkat_Radio_POC_PGN.xlsx` (2 sheets), `Rekapitulasi_Perangkat_Radio_POC.csv` (75), `Rekapitulasi_Grouping_Channel_POC.csv` (76), `Database_Perangkat.pdf` (7pp), `surat izin masuk installasi.pdf`

Classification legend: **AUTO** pulled from master/history · **MANUAL/INPUT** user typed · **CALCULATED** derived server-side · **IMPORTED** Excel/CSV/external · **REFERENCE** lookup/external link · **TBD** unconfirmed — AGENTS §5

All identifiers are **STRING exact**, preserve leading zeros. Do not coerce to integer/float. See CONFLICT_LOG.

---

## A. Report Metadata

Candidate entity: `reports` — one row per custom reporting period (AGENTS §4: `period_start`/`period_end` as dates, not calendar month).

| Canonical | Visible/Source | Type | Nullable | ExactString | Classification | Source Evidence | Validation | Notes |
|---|---|---|---|---|---|---|---|---|
| report_id | — | string (UUID/CUID) | NO | — | AUTO (generated) | AGENTS §18 recommended stable PK | uuid | Internal PK |
| region | Region | string | NO | — | AUTO | Cover `REGION I` + XLSX `Lokasi` grouping `Region 1` | enum `REGION I` | Initial target Region I |
| area | Area | string | NO | — | AUTO | Cover `AREA LAMPUNG` · Table 2–5 filtered to 13 `LAMP_*` aliases | enum `LAMPUNG/MEDAN/BATAM/DUMAI/PALEMBANG` | One report per area |
| period_start | Periode: … s.d. … | date | NO | — | INPUT | FORENSIC §4: 5 sectPr; Blueprint example 21 Aug–20 Sep 2026; P025 `Periode:  s.d` blank | date, start<end | Custom period |
| period_end | Periode: … s.d. … | date | NO | — | INPUT | same | date |  |
| period_label | Periode (human) | string (derived) | NO | — | CALCULATED | format `period_start`→`period_end` | — | Presentation only |
| contract_number | No. Kontrak | string | NO | YES | REFERENCE | PDF/Docx header `061200.PK/HK.02/OMM/2024` | regex | From all PDFs pp3–9 |
| contract_name | Pekerjaan Penyediaan Layanan Sistem Radio Komunikasi | string | YES | — | REFERENCE | PDF header | — | TBD if stored or template literal |
| report_version | — | integer | NO | — | CALCULATED/AUTO | AGENTS §11.4 versioning | auto-inc | Per report artifacts |
| template_version | MONTHLY REPORT … September.docx | string | NO | — | REFERENCE | `MONTHLY REPORT REGION I AREA LAMPUNG September.docx` 6.76MB | semver/file hash | Pin DOCX template used |
| status | — | enum `DRAFT/REVIEW/GENERATED/ARCHIVED` | NO | — | AUTO (workflow) | AGENTS §14 pipeline 10 steps | enum | TBD workflow |
| generated_at | — | datetime | YES | — | AUTO | pipeline step 7–8 | datetime | Nullable until generated |
| area_filter | — | derived | — | — | CALCULATED | 13 LAMP aliases in T2–T5 | — | Determines snapshot scope |

**TBD in A:** `generated_by`, `approved_by`, `approval_workflow` — AGENTS §24 open questions; do not invent. `period_label` locale `id-ID` to confirm.

---

## B. Device Master — `devices`

Canonical entity proven by XLSX `Rekapitulasi Perangkat` (A1:I80, 75 aliases) + CSV 75 + DOCX T0 76x9 + PDF 7pp. **75 devices across 5 locations** (Medan 30, Batam 12, Dumai 10, Palembang 10, Lampung 13).

| Visible (XLSX/CSV/T0 header) | Canonical | Type | Nullable | ExactString | Classification | Validation | Notes |
|---|---|---|---|---|---|---|---|
| No. | no | integer | YES | — | REFERENCE | 1..75 | Row ordinal, not PK; gap at 75? |
| Lokasi | location | string | NO | — | AUTO | enum `Medan/Batam/Dumai/Palembang/Lampung` + grouping `Kantor/STASIUN/Offtake` | Grouping refines location |
| Alias | alias | string | NO | YES | AUTO (PK candidate) | `^\(REG 1\) [A-Z0-9_/\- ]+$` | Preserve exact incl. spaces; normalized only for matching (see ALIAS_MATCHING_RULES) |
| Tipe Radio POC / Tipe Radio | radio_type | string | NO | — | AUTO | enum `PNC460 UL` `VM580D` `PNC360s` `MNC360` |  |
| Serial Number (SN) | serial_number | string | NO | YES | AUTO | `^[0-9A-Z]+$` unique | String, e.g. `23N07A0001` |
| Subscribe Number | subscribe_number | string | NO | YES | AUTO | `^\d{7}$` unique, leading zeros | `0000101`…`0000176` gap 0000175; never int |
| GSM Number | gsm_number | string | YES | YES | AUTO | `^08\d{8,11}$` | `081181279269`; VM580D has value but no IMEI |
| IMEI 1 | imei_1 | string | YES | YES | AUTO | `^\d{15}$` or null | 15 digits or `-`; PNC360s single IMEI, VM580D null |
| IMEI 2 | imei_2 | string | YES | YES | AUTO | `^\d{15}$` or null | Second slot; `-` → null semantically but store raw |

**Validation rules:** treat empty/ `-` as raw `"-"` (see §F RAW), canonical null TBD. Do not float. Unique constraints on `alias`, `subscribe_number`, `serial_number` after conflict resolution. `gsm_number` not unique-constrained without confirmation.

Raw vs Canonical examples:

| RAW | CANONICAL | NORMALIZATION | STATUS |
|---|---|---|---|
| `"0000163"` | `"0000163"` | NONE | CONFIRMED |
| `"081181279269"` | `"081181279269"` | NONE | CONFIRMED |
| `"-"` (IMEI) | `null` (candidate) | `"-"→null` | INFERRED — pending PIC; keep RAW |
| `"(REG 1)  MDN_SECURITY_GLUGUR"` | `"(REG 1) MDN_SECURITY_GLUGUR"` | collapse spaces | INFERRED — see CONFLICT_LOG |

---

## C. Grouping / Channel — `device_groupings` + `groupings`

Source: `Rekapitulasi_Grouping_Channel_POC.csv` 76 rows + XLSX sheet2 75 rows + DOCX T1 77x4 + PDF pp7-9. Columns: `No., Alias, Lokasi, Grouping/Channel`.

| Visible | Canonical | Type | Nullable | Classification | Notes |
|---|---|---|---|---|---|
| Alias | grouping.alias | string | NO | AUTO (FK→devices.alias) |  |
| Lokasi | grouping.location | string | NO | AUTO | `Kantor PGN Glugur`, `Offtake Pasar IX`, `PGN Area Lampung` — more granular than device `Lokasi` |
| Grouping/Channel | grouping.channel_raw | string | NO | AUTO/IMPORTED | Comma-separated list, e.g. `Operation 1, Lokal Medan, All Region` |

**Relationship:** evidence suggests **ONE alias → ONE channel_raw string** containing multiple channel tokens comma-separated. Tokenized, one device participates in multiple logical groups → logically **ONE_TO_MANY** (device→channels) if exploded, but stored as denormalized string → **UNKNOWN** whether to normalize to junction table. **Do not guess.**

| Alias example | channel_raw |
|---|---|
| `(REG 1) MDN_GENERAL MANAGER` | `Operation 1, Lokal Medan, All Region` |
| `(REG 1) LAMP_OFFTAKE_SUTAMI-1` | `Operation 1, Lokal Lampung, Lokal Offtake Sutami` |
| `(REG 1) LAMP_SEC_SUTAMI-1` | `Security 1, Security Lampung, Lokal Offtake Sutami` |

Conflict: `Lokal Offtake SKU` truncated (should be `SKU` vs `SKUD`?) alias `LAMP_OFFTAKE_SKUD-1` → channel says `SKU`. Status **UNRESOLVED**; keep raw. Count mismatch XLSX 75 vs CSV 76 vs DOCX 76 → one extra grouping row vs device; keep as `CONFLICT_NEEDS_CONFIRMATION`.

---

## D. 2.1 Preventive Schedule — TABLE 2 (14×7)

13 Lampung aliases. XML grid 7 `536/3365/1207/1236/1947/224/1221` tblW `5000 pct` font Aptos sz20 bold header, data rows sparse (3 cells).

| Visible | Canonical | Type | Nullable | Classification | Notes |
|---|---|---|---|---|---|
| No. | schedule.no | integer | YES | TBD | Empty col |
| Alias | schedule.alias | string FK | NO | AUTO |  |
| Jadwal Rencana Periode Berjalan | schedule.planned_current | date or string | YES | TBD → INPUT/MANUAL | All 13 cells blank |
| Jadwal Realisasi Periode Berjalan | schedule.realized_current | date or string | YES | TBD → INPUT/MANUAL | blank |
| Keterangan | schedule.description | string | YES | MANUAL | blank |
| *(empty header C5)* | — | — | — | TBD | `SOURCE_AMBIGUITY`: gray `BFBFBF` 115 pct spacer; possible legacy merge |
| Jawal Rencana Periode Berikutnya | schedule.planned_next | date/string | YES | TBD | `SOURCE_TEXT="Jawal"` typo — `NORMALIZED="Jadwal"` INFERRED, do not silent-correct |

RAW preservation:

| RAW | CANONICAL candidate | STATUS |
|---|---|---|
| `"Jawal Rencana Periode Berikutnya"` | `"Jadwal Rencana Periode Berikutnya"` | `SOURCE_TEXT` preserved, `canonical_candidate` INFERRED |

All date cells **nullable YES**, free-text.

---

## E. 2.2 Call Duration — TABLE 3 (15×4)

Grid `564/3419/1384/1458` tblW 3505 pct. 13 rows populated in template (filled example, not blank) + Total row.

| Visible | Canonical | Type | Nullable | Classification | Evidence |
|---|---|---|---|---|---|
| No. | call.no | integer | YES | TBD | empty |
| Alias | call.alias | string FK | NO | AUTO |  |
| Subscribe Number | call.subscribe_number | string | NO | AUTO | `0000163`–`0000176` gap 175, STRING exact |
| Call Duration (Minutes) Periode Saat Ini | call.raw_duration | string `HH:MM:SS` | YES | TBD → IMPORTED/MANUAL | `00:00:08` … `01:26:00`; keep raw string |
| (derived) | call.duration_seconds | integer seconds | YES | CALCULATED (candidate) | `raw→seconds` if needed |
| Total | call.total | string `HH:MM:SS` / human `1 Jam 41 Menit 54 Detik` | YES | TBD → CALCULATED? | Row `Total` blank in table; Note P063 `Total waktu … 1 Jam 41Menit 54 Detik` |
| Keterangan tambahan | call.note | string | YES | MANUAL | `Keterangan tambahan, jika ada:` blank |
| *(implicit)* Date-Time Last Contact | call.last_contact | datetime | YES | TBD | Heading says `Date-Time Last Contact` but no column — `SOURCE_AMBIGUITY` |

**Total classification:** `TBD` — cannot prove sum vs manual. AGENTS says CALCULATED but template alone insufficient. Keep both `raw_total` + `calculated_total_seconds` candidate.

| RAW | CANONICAL | NORMALIZATION | STATUS |
|---|---|---|---|
| `"00:37:00"` | `"00:37:00"` / `2220` sec | `HH:MM:SS→seconds` | CONFIRMED raw, CALCULATED candidate INFERRED |
| `"1 Jam 41 Menit 54 Detik"` | `"01:41:54"` | parse human | INFERRED |

---

## F. 2.3 Device Management — TABLE 4 (14×10)

Grid 10 `687/3245/1033/856/1205/1191/1437/1437/1437/1420`. Heavily ambiguous — populated with symbols.

| Visible | Canonical | Type | Nullable | Classification | Notes |
|---|---|---|---|---|---|
| No. | dm.no | integer | YES | TBD | empty |
| Alias | dm.alias | string FK | NO | AUTO |  |
| Last Checked Battery Level (%) | dm.last_checked / dm.battery_level | ? | YES | MANUAL | Header conflates two concepts; R02 shows `664` under this col — possible misalignment. Store as `last_checked` (date?) + `battery_level` separate TBD |
| Wifi Usage (MB) | dm.wifi_current | numeric string | YES | MANUAL/IMPORTED | Unit MB; some blank |
| Wifi Usage (MB) P-1 | dm.wifi_prev | numeric string | YES | CALCULATED/AUTO (history) | Previous period |
| Compiring Usage Wifi | dm.wifi_comparison | enum `>`/`<`/`-`/blank | YES | CALCULATED | `SOURCE_TEXT="Compiring"` typo preserved |
| GSM Usage (MB) | dm.gsm_current | numeric string | YES | MANUAL |  |
| GSM Usage (MB) P-1 | dm.gsm_prev | numeric string | YES | CALCULATED/AUTO |  |
| Compiring Usage GSM | dm.gsm_comparison | enum `>`/`<` | YES | CALCULATED | typo |
| GSM 80% dari Maximum Quota GB | dm.gsm_80pct | enum/boolean | YES | CALCULATED | Header truncated `GSM 80% dari  GB`; threshold indicator |

**Raw representation MUST be kept** — do not collapse `"> 664"` to `664`.

| RAW | SEMANTIC candidate | CANONICAL | STATUS |
|---|---|---|---|
| `"-"` | N/A / not measured / null ? | TBD | **UNRESOLVED** — do not assume null |
| `">"` | greater than P-1 or threshold | `GREATER` | INFERRED, needs business rule |
| `"<"` | less than | `LESS` | INFERRED |
| `"664"` / `"741"` (R02) | numeric wifi usage | `"664"` string numeric | CONFIRMED raw; alignment TBD |
| `""` (blank) | not filled | `null` candidate | TBD |

Classification: Battery/WiFi/GSM current = **MANUAL/INPUT** (MVP, AGENTS §12), comparisons + 80% = **CALCULATED**, P-1 = **CALCULATED/AUTO**.

---

## G. 2.4 Preventive Inspection — TABLE 5 PRIMARY (16×16)

XML: R0 `gridSpan [1,1,4,8,2]` h237 `vMerge restart` Software/Hardware/System; R1 `[1,1,2x7]` OS/App/Camera/LCD/Network/Charge/Modulation h1304; R2 `O/N ×14` h225. No `w:checkBox`/`w:sym` in data rows (CHECKBOX_SPEC). 13 data rows empty (no `w:t`). Header `O`/`N` are labels, not state.

Canonical hierarchy (confirmed by XML, not invented):

```
preventive_inspection  (per report_id + alias)
├── software
│   ├── operating_system {ok, nok}  → inspection_status OK|NOK|TBD
│   └── application      {ok, nok}
├── hardware
│   ├── camera           {ok, nok}
│   ├── lcd              {ok, nok}
│   ├── network          {ok, nok}
│   └── charge           {ok, nok}
└── system
    └── modulation_check {ok, nok}
```

| Canonical leaf | Visible path | Type | Classification | Notes |
|---|---|---|---|---|
| inspection.software.os.ok / .nok | Software → Operating System → O/N | enum `OK/NOK/TBD` | MANUAL (checklist) | App stores `OK/NOK`, renders `O/N` per Note `O=OK N=NOK` P077 |
| inspection.software.app.ok/.nok | Software → Application → O/N | same | MANUAL |  |
| inspection.hardware.camera.ok/.nok | Hardware → Camera → O/N | same | MANUAL |  |
| inspection.hardware.lcd.ok/.nok | Hardware → LCD → O/N | same | MANUAL |  |
| inspection.hardware.network.ok/.nok | Hardware → Network → O/N | same | MANUAL |  |
| inspection.hardware.charge.ok/.nok | Hardware → Charge → O/N | same | MANUAL |  |
| inspection.system.modulation.ok/.nok | System → Modulation Check → O/N | same | MANUAL |  |

Do **not** model as `checkbox boolean` — source is typed `O`/`N` letter. NOK may link to corrective (AGENTS §13 optional, not auto). All 14 cells per row nullable YES until inspected.

---

## H. 2.5 Corrective Maintenance — TABLE 6 (11×7)

Empty template rows (no evidence of actual records). Header only.

| Visible | Canonical | Type | Nullable | Classification | Notes |
|---|---|---|---|---|---|
| No. | corrective.no | integer | YES | TBD |  |
| Tanggal | corrective.date | date | YES | INPUT |  |
| Alias | corrective.alias | string FK | YES | AUTO/INPUT |  |
| Lokasi | corrective.location | string | YES | AUTO |  |
| Anomali | corrective.anomaly | string | YES | MANUAL | Finding |
| Solusi | corrective.solution | string | YES | MANUAL |  |
| Status | corrective.status | enum | YES | MANUAL | Open/Closed TBD |

**Empty row ≠ record.** Do not create 10 corrective rows because template has 10 rows. Records are transactional, created only when NOK finding exists.

---

## I. 2.6 Schedule & Realization Reference — P084-086

Not a table. Paragraphs `1.1. Sub Judul` `Jadwal dan Realisasi` + `bisa di isi di link sharepoint berikut` + URL `https://pgascom.sharepoint.com/:x:/r/sites/ROSUMBAGUT398/.../Jadwal%20PM%20SIRKOM%202025.xlsx`.

| Field | Canonical | Type | Classification | Notes |
|---|---|---|---|---|
| sharepoint_url | schedule.sharepoint_url | string (URL) | REFERENCE/EXTERNAL_SOURCE |  The link itself; not primary DB field |
| display_text | — | string | REFERENCE | `Jadwal dan Realisasi bisa di isi di link…` |
| schedule_data | — | TBD | IMPORTED/EXTERNAL_SOURCE or TBD | If imported from that XLSX, then IMPORTED; else still external reference. Do not assume immediate import |

Classify as **REFERENCE / EXTERNAL_SOURCE**; `TBD` whether becomes IMPORTED. Not blocking device snapshot.

---

## J. 2.7 Evidence / Documentation — TABLE 7 (14×5)

Grid not forensic-deep but logical 5 cols. 13 aliases + header. Also 5 section foto pages (word/media 84 images, many jpegs 16–71KB) present but not per-device in template T7.

| Visible | Canonical | Type | Classification | Notes |
|---|---|---|---|---|
| No | evidence.no | integer | TBD | `1`–`13` populated |
| Alias | evidence.alias | string FK | AUTO |  |
| Evidence Battery | evidence.battery_ref | file/image ref | TBD → UPLOAD (AGENTS §14) | Cell empty placeholder — likely image/file key, not URL |
| Evidence WLAN Data Usage | evidence.wlan_ref | file ref | TBD |  |
| Evidence GSM Data Usage | evidence.gsm_ref | file ref | TBD |  |

Also: `word/media` contains 84 images (PNG/JPEG) but mapping to evidence per device not explicit in template. Storage: object storage (MinIO/S3) per AGENTS §10; DB stores metadata + object key, not binary. Classification **UPLOAD/TBD** (specific mandatory rules TBD §24). Do not specify storage implementation beyond reference.

Permit (`surat izin masuk installasi.pdf` 1pp Page 25/26) = **UPLOAD/ATTACHMENT** per AGENTS §15, not reconstructed form — see Evidence vs Permit separation.

---

## Summary Counts

| Classification | Count | Examples |
|---|---|---|
| **AUTO** | 13 | alias, subscribe_number, radio_type, location (master), SN, GSM, IMEI, grouping tokens |
| **MANUAL/INPUT** | 22+ | battery, wifi_current, gsm_current, last_checked, inspection O/N (14 leaves), schedule dates, anomaly/solution, keterangan |
| **CALCULATED** | 8+ | wifi_prev, gsm_prev, wifi_comparison, gsm_comparison, gsm_80pct, total call duration, period_label, report_version |
| **IMPORTED** | 3 candidate | call duration (if from POC), wifi/gsm if from export, schedule if from SharePoint XLSX |
| **REFERENCE** | 5 | contract_number/name, template_version, sharepoint_url, note labels (`O=OK`), contentControls |
| **TBD** | 14 | T2 C5 empty, `Jawal` canonical, Last Contact format, T4 `-`/ `>` semantics, `664` alignment, `SKU/SKUD`, 0000175 gap, sharepoint data mapping, status enum values, mandatory evidence rules |

Total distinct canonical fields documented: **~65**. Fields **not safe for Prisma** until blocker resolved: all TBD rows above (especially T2 C5, T4 semantics, Last Contact, sharepoint schema).

---

## Traceability

Every field traceable to: `FORENSIC_REPORT §6` table forensic, `FIELD_MAPPING 2.1–2.4` evidence column, `CONFLICT_LOG` alias conflicts, `CHECKBOX_SPEC` mechanism, or raw XLSX/CSV/PDF row. Typos `Jawal`/`Compiring` preserved as `SOURCE_TEXT` with `NORMALIZED_INTERPRETATION` separate.
