# DOCX_TEMPLATE_INVENTORY_J — R-MARS (PLAN J.1)

**SOURCE FILES WERE NOT MODIFIED — BASELINE XML SIGNATURE**

Generated: 2026-10-02 | Template: `bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx`

## File

| Item | Value |
|---|---|
| File | `MONTHLY REPORT REGION I AREA LAMPUNG September.docx` |
| Size | 6,763,476 bytes |
| SHA256 | `e3d541a0f9eae3394c738c70e48a54c934760c93f1b757ded1eebcf58c9b187b` |
| `word/document.xml` size | 3,391,900 bytes |
| ZIP parts total | 134 |
| `word/media` count | 84 (image1.png 1240250, image4.png 1240250, PNG/JPEG 84) |
| Header count | 7 (`header1.xml` 14872, `header2.xml` 13753, `header3.xml` 13755, `header4.xml` 2766 + 3 extra) |
| Footer count | 7 (`footer1.xml` 4511, `footer2.xml` 2924, `footer3.xml` 4754, `footer4.xml` 4744 + 3 extra) |
| `_rels/.rels` + `word/_rels/document.xml.rels` | 14,243 bytes |
| `word/styles.xml` | 360,032 bytes, 341 styles |
| `word/settings.xml` | 387,151 bytes |

## Document Structure

| Metric | Before | Note |
|---|---|---|
| Tables (`<w:tbl>`) | 8 | T0 Master 76 rows, T1 Grouping 77, T2 14, T3 15, T4 14, T5 16, T6 11, T7 14 |
| Sections (`<w:sectPr>`) | 5 | sect 0: portrait 11906x16838, sect 1: landscape 16838x11906 (T0–T1), sect 2: portrait (2.1–2.2), sect 3: landscape (2.3–2.4), sect 4: portrait (2.5–2.7 + penutup) |
| Page breaks (`w:type="page"`) | 5 | Section breaks + explicit page breaks |
| Orientation | Mixed portrait/landscape | T1, T3–T5 landscape; rest portrait |
| Page size (`w:pgSz`) | 11906×16838 (A4) / 16838×11906 landscape | Margins `top 1440 bottom 1440 left 1080 right 1080` |

## Table Inventory (structural signature, NOT index-only)

| Idx | Logical | Signature (`tblGrid`/`gridCols`/`widths`/`rows`) | Rows | Cols | Purpose |
|---|---|---|---|---|---|
| T0 | Master | `gridCols 9` widths `536/1225/3736/1215/1379/1194/1605/1889/1889` `tblW 5000 pct` `TableGrid` | 76 | 9 | `1.2 Rekapitulasi Alias, Tipe Radio POC, SN, Subscribe, GSM, IMEI` — 75 devices + header |
| T1 | Grouping | `gridCols 4` widths `563/3686/1982/3505` | 77 | 4 | `1.3 Daftar Grouping/Channel` — 76 groupings + header |
| T2 | **Section 2.1** | `gridCols 7` widths `536/3365/1207/1236/1947/224/1221` `tblW 5000 pct` `borders single sz4` `sh BFBFBF w115` spacer C5 | 14 | 7 | `Jadwal Rencana Kegiatan Pemeliharaan Preventive` — header `No. \| Alias \| Jadwal Rencana \| Jadwal Realisasi \| Keterangan \| (spacer BFBFBF) \| Jawal…` |
| T3 | **Section 2.2** | `gridCols 4` widths `564/3419/1384/1458` `tblW 3505 pct` | 15 | 4 | `Call Duration dan Date-Time Last Contact` — header `No. \| Alias \| Subscribe \| Call Duration` + Total row blank + `* Hapus jika tidak ada di lokasi.` |
| T4 | **Section 2.3** | `gridCols 10` widths `687/3245/1033/856/1205/1191/1437/1437/1437/1420` `tblW 5000 pct` | 14 | 10 | `Device Management – Baterai dan Penggunaan Data` — header `No. \| Alias \| Last Checked Battery Level (%) \| Wifi Usage (MB) \| Wifi P-1 \| Compiring Wifi \| GSM \| GSM P-1 \| Compiring GSM \| GSM 80% dari Maximum Quota` |
| T5 | **Section 2.4 PRIMARY** | `gridCols 16` widths `536/3372/406/412/408/412/408/410/409/411/409/411/411/423/454/444` `tblW 5000 pct` `gridSpan [1,1,4,8,2] / [1,1,2×7] / O/N×7` `vMerge restart/continue` `trHeight 237/1304/225` `w:checkBox 0` | 16 | 16 | `Preventive Maintenance – Parameter Inspeksi` — 3-level header `Software(4)/Hardware(8)/System(2)` → `OS/App/Camera/LCD/Network/Charge/Modulation` → `O/N` |
| T6 | **Section 2.5** | `gridCols 7` widths `536/1305/2315/1334/1719/??/808` | 11 | 7 | `Corrective Maintenance – Parameter Inspeksi` — header `No. \| Tanggal \| Alias \| Lokasi \| Anomali \| Solusi \| Status` — 10 empty rows |
| T7 | **Section 2.7** | `gridCols 5` widths `562/1522/2563/2235/2134` | 14 | 5 | `Foto Dokumentasi` — header `No \| Alias \| Evidence Battery \| WLAN \| GSM` — 13 LAMP rows empty refs |

## T5 Structural Signature (PRIMARY — fidelity test)

Stored baseline before modification — **must remain unchanged** after generation:

```
T5 idx=5
  tblGrid: 16 cols widths [536,3372,406,412,408,412,408,410,409,411,409,411,411,423,454,444]
  tblW: 5000 pct
  tblBorders: single sz4 auto (top/left/bottom/right/insideH/insideV)
  tblLook: 04A0 firstRow1
  R0: cells=5 gridSpan=[1,1,4,8,2] vals ["No.","Alias","Software","Hardware","System"] vMerge restart×2 trHeight 237 hRule unspecified
  R1: cells=9 gridSpan=[1,1,2,2,2,2,2,2,2] vals ["","", "Operating System","Application","Camera","LCD","Network","Charge","Modulation Check"] vMerge continue×2 trHeight 1304
  R2: cells=16 gridSpan=[1×16] vals ["","", "O","N","O","N","O","N","O","N","O","N","O","N","O","N"] trHeight 225
  R03–R15: 13 data rows each 14 empty cells (no w:t) — plain empty cells, not control
  vMerge: 6 occurrences (R0 C0/C1 restart + R1/R2 continue)
  tcW sample: pct widths 275,1732,841,1691,461,275…
  trHeights: (R0 237, R1 1304, R2 225)
  w:checkBox: 0, w:sym: 195 not T5, U+2610: 1 not T5, w:drawing: 64 headers
  Borders: unchanged; Shading: TableGrid default (no per-cell shd in R2); Fonts: Aptos sz20 bold header; Alignment: jc center / va center / va bottom
```

## Section Mapping

- Section 2.6 `Jadwal dan Realisasi` is **paragraph hyperlink**, not a table — P086 `https://pgascom.sharepoint.com/:x:/r/sites/ROSUMBAGUT398/_layouts/15/Doc.aspx?sourcedoc=%7B0A799167-4E61-486A-BB1B-D69BEC2C5E8F%7D&file=Jadwal%20PM%20SIRKOM%202025.xlsx&action=default` + `Jadwal dan Realisasi bisa di isi di link sharepoint berikut yaa` — preserved as REFERENCE (B13a).

## Preservation Checklist (baseline)

- [x] `BFBFBF w=115` spacer C5 in T2 (tcW width, not value) — keep
- [x] `Jawal` preserved (B02) — do not correct to Jadwal
- [x] `Compiring` preserved (B03) — do not correct to Comparing
- [x] `SKU` raw preserved (B11) — never SKU→SKUD
- [x] `115` is tcW width, not business value
- [x] `0000175` gap not invented — 13 LAMP rows
- [x] `SKU/SKUD`, `P-1`, `GSM 80%` quota remain raw/TBD — no typed promotion
- [x] `alias_raw` exact, `subscribeNumber` STRING `0000163`

## Traceability

`FORENSIC_REPORT §6` grids/`BFBFBF`/`gridSpan`, `FIELD_MAPPING 2.1-2.4`, `CHECKBOX_SPEC` (`w:checkBox 0`), `CONFLICT_LOG` 75 vs 76, `CALCULATION_RULES` TBD, `AGENTS §5/§6/§7/§11/§15/§17/§24`, `PIC_SIGNOFF_QUESTIONNAIRE` 7 CONFIRM + 7 DEFER (F2.1 normalized, 14 detail Status OK).
