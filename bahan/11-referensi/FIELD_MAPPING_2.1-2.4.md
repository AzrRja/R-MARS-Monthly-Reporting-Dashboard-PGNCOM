# FIELD_MAPPING 2.1–2.4 — R-MARS
**READ-ONLY FORENSIC ANALYSIS — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 14:15
Template: `MONTHLY REPORT REGION I AREA LAMPUNG September.docx` Tables 2–5

Classification legend: **AUTO**=master/report history, **MANUAL**=user input, **INPUT**=user typed, **CALCULATED**=derived, **IMPORTED**=Excel/CSV/external, **REFERENCE**=lookup, **TBD**=unconfirmed — per AGENTS §5

## 2.1 Jadwal Rencana Kegiatan Pemeliharaan Preventive — TABLE 2 (14x7)
| Table | Visible Field | Canonical Field | Source | Classification | Type | Nullable | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| T2 | No. | jadwal.no | — | TBD | integer (row num) | YES | Header only, no values | Row numbering implicit |
| T2 | Alias | jadwal.alias | devices.alias | AUTO | string | NO | 13 rows: `(REG 1) LAMP_OMM` … `LAMP_SECURITY` | Must match master exactly; string |
| T2 | Jadwal Rencana Periode Berjalan | jadwal.rencana_berjalan | TBD | TBD | date? string | YES (empty) | All cells blank in template | INPUT/MANUAL — period_start→period_end |
| T2 | Jadwal Realisasi Periode Berjalan | jadwal.realisasi_berjalan | TBD | TBD | date? string | YES (empty) | All blank | INPUT/MANUAL |
| T2 | Keterangan | jadwal.keterangan | TBD | TBD | string | YES (empty) | All blank | MANUAL free text |
| T2 | *(empty column header)* | — | — | TBD | — | — | Header R00 C5 is empty string | SOURCE_AMBIGUITY: possible merged cell split; xml grid 7 but header C5 blank |
| T2 | Jawal Rencana Periode Berikutnya | jadwal.rencana_berikutnya | TBD | TBD | date? string | YES | SOURCE_TEXT=`Jawal` (typo) | NORMALIZED_INTERPRETATION=`Jadwal`; DO NOT silent-correct |

**2.1 Notes:** `Jawal` confirmed via docx text extraction (T2 R00 C6). Grid 7 vs 6 visible headers ⇒ C5 empty may be spacing/legacy merge. All date cells are MANUAL/INPUT pending SharePoint/Excel source (see P086 link). Nullable YES.

## 2.2 Call Duration dan Date-Time Last Contact — TABLE 3 (15x4)
| Table | Visible Field | Canonical Field | Source | Classification | Type | Nullable | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| T3 | No. | call.no | — | TBD | integer | YES | empty col | implicit |
| T3 | Alias | call.alias | devices.alias | AUTO | string | NO | 13 aliases LAMP_* | string exact |
| T3 | Subscribe Number | call.subscribe_number | devices.subscribe_number | AUTO | string | NO | `0000163`…`0000176` (gap 0000175) | STRING preserve leading zero; never int/float |
| T3 | Call Duration (Minutes) Periode Saat Ini | call.duration_current | TBD/IMPORTED | TBD | HH:MM:SS string | YES (populated in template) | `00:00:08` … `01:26:00` | Template shows values — likely IMPORTED/MANUAL from POC system; keep HH:MM:SS, do not float |
| T3 | Total | call.total | CALCULATED? | TBD | HH:MM:SS | YES | Text `Total` row + Note `Total waktu … 1 Jam 41 Menit 54 Detik` | TBD whether sum of rows or manual; AGENTS says CALCULATED but source insufficient |
| T3 | Note | — | — | REFERENCE | — | — | `Total waktu … 1 Jam 41Menit 54 Detik` at P063 | Human-readable total |
| T3 | Keterangan tambahan | call.keterangan | TBD | MANUAL | string | YES (empty) | `Keterangan tambahan, jika ada:` blank line | Free text |
| T3 | (implicit) Last Contact datetime | call.last_contact | TBD | TBD | datetime | YES | Not visible as column in this template version — may be combined or omitted | TBD; heading says `Date-Time Last Contact` but no column — SOURCE_AMBIGUITY |

**2.2 Evidence:** Subscribe numbers are STRING; duration populated suggests this template is a filled example, not blank. Total string vs sum needs validation.

## 2.3 Device Management — Baterai dan Penggunaan Data — TABLE 4 (14x10)
| Table | Visible Field | Canonical Field | Source | Classification | Type | Nullable | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| T4 | No. | dm.no | — | TBD | integer | YES | empty | implicit |
| T4 | Alias | dm.alias | devices.alias | AUTO | string | NO | 13 LAMP aliases | |
| T4 | Last Checked Battery Level (%) | dm.battery_level | TBD | MANUAL | string/numeric? | YES | Values `-`, `>`, `<`, `664`,`741` mixed | SOURCE_AMBIGUITY: R02 shows `664`/`741` under Last Checked?? Column alignment TBD; `-` semantic unknown |
| T4 | Wifi Usage (MB) | dm.wifi_current | TBD | MANUAL/IMPORTED | numeric string? | YES | blank/`664`/`>`/`<` | Unit MB; some rows blank |
| T4 | Wifi Usage (MB) P-1 | dm.wifi_prev | history | CALCULATED/AUTO | numeric | YES | blank/`741`/`<` | P-1 = previous period |
| T4 | Compiring Usage Wifi | dm.wifi_comparison | CALCULATED | CALCULATED | enum `>`/`<` | YES | `>` `<` | SOURCE_TEXT=`Compiring` (typo for Comparing) — preserve |
| T4 | GSM Usage (MB) | dm.gsm_current | TBD | MANUAL | numeric | YES | blank | |
| T4 | GSM Usage (MB) P-1 | dm.gsm_prev | history | CALCULATED | numeric | YES | blank | |
| T4 | Compiring Usage GSM | dm.gsm_comparison | CALCULATED | CALCULATED | enum | YES | `>` `<` | typo preserved |
| T4 | GSM 80% dari GB | dm.gsm_80pct | CALCULATED | CALCULATED | boolean/checkbox? | YES | `-` `>` `<` | Threshold indicator; header truncated `GSM 80% dari  GB` — missing `Maximum Quota` value |

**2.3 Critical ambiguities:** Header `Compiring` confirmed source typo (not silent fix). R01 `> <` etc. suggest template example has comparison symbols but no numeric values for most rows — indicates table is partially filled example. `-` may mean N/A or 0 or not checked — TBD, do not assume null. Numeric `664`/`741` in R02 may be mis-aligned due to `>`/`<` columns; actual mapping needs workbook source. All MANUAL fields nullable YES.

## 2.4 Preventive Maintenance — Parameter Inspeksi — TABLE 5 (16x16 PRIMARY FIDELITY)
| Table | Visible Field | Canonical Field | Source | Classification | Type | Nullable | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|
| T5 | No. / Alias | inspection.alias | devices.alias | AUTO | string | NO | 13 aliases | |
| T5 | Software → Operating System → O | inspection.software.os.ok | checklist | MANUAL | O/N | YES (empty) | 3-level header | O=OK |
| T5 | Software → Operating System → N | inspection.software.os.nok | checklist | MANUAL | O/N | YES | | N=NOK |
| T5 | Software → Application → O | inspection.software.app.ok | checklist | MANUAL | O/N | YES | | |
| T5 | Software → Application → N | inspection.software.app.nok | checklist | MANUAL | O/N | YES | | |
| T5 | Hardware → Camera → O | inspection.hardware.camera.ok | checklist | MANUAL | O/N | YES | | |
| T5 | Hardware → Camera → N | inspection.hardware.camera.nok | checklist | MANUAL | O/N | YES | | |
| T5 | Hardware → LCD → O | inspection.hardware.lcd.ok | checklist | MANUAL | O/N | YES | | |
| T5 | Hardware → LCD → N | inspection.hardware.lcd.nok | checklist | MANUAL | O/N | YES | | |
| T5 | Hardware → Network → O | inspection.hardware.network.ok | checklist | MANUAL | O/N | YES | | |
| T5 | Hardware → Network → N | inspection.hardware.network.nok | checklist | MANUAL | O/N | YES | | |
| T5 | Hardware → Charge → O | inspection.hardware.charge.ok | checklist | MANUAL | O/N | YES | | |
| T5 | Hardware → Charge → N | inspection.hardware.charge.nok | checklist | MANUAL | O/N | YES | | |
| T5 | System → Modulation Check → O | inspection.system.modulation.ok | checklist | MANUAL | O/N | YES | | |
| T5 | System → Modulation Check → N | inspection.system.modulation.nok | checklist | MANUAL | O/N | YES | | |

**2.4 Structure (canonical):**
```
preventive_inspection
├── software
│   ├── operating_system {ok, nok}
│   └── application {ok, nok}
├── hardware
│   ├── camera {ok, nok}
│   ├── lcd {ok, nok}
│   ├── network {ok, nok}
│   └── charge {ok, nok}
└── system
    └── modulation_check {ok, nok}
```
**Header forensic:** L1 `Software(4 cols) | Hardware(8) | System(2)` ; L2 `Operating System(2) | Application(2) | Camera(2) | LCD(2) | Network(2) | Charge(2) | Modulation Check(2)` ; L3 `O | N` ×7. No gridSpan/vMerge — 16 physical gridCols = 16 logical cols (xml forensic shows gridSpan=1 for all cells in rows 0-2). Shading likely gray for headers. All 13 data rows empty — to be filled O/N per device.

**2.4 TBD:** whether NOK triggers Corrective (AGENTS §13: optional linkage, not auto). Status representation: template note `O = OK, N = NOK` but app stores `OK/NOK`.

## Summary Classification Table
| Source class | Fields |
|---|---|
| AUTO | alias, subscribe_number, device identity (from snapshot) |
| MANUAL | battery, wifi_current, gsm_current, last_checked, inspection O/N, jadwal, keterangan, corrective anomali/solusi |
| CALCULATED | wifi_prev (P-1), gsm_prev, wifi_comparison, gsm_comparison, gsm_80pct, total call duration |
| IMPORTED | call duration (if from POC), wifi/gsm if from export |
| TBD | Last Contact datetime, `Jadwal` exact format, empty column T2 C5, `-` semantics, `664/741` alignment |
