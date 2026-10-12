# DOCX_INJECTION_MAP_J — R-MARS (PLAN J.2)

**SAFE PLACEHOLDER STRATEGY — XML-PRESERVING — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 | Template: `MONTHLY REPORT REGION I AREA LAMPUNG September.docx` SHA256 `e3d541a0f9eae3394c738c70e48a54c934760c93f1b757ded1eebcf58c9b187b`

> Strategy: **Do not insert arbitrary placeholders.** Template has **no existing `{{placeholder}}`**. Mapping is **explicit XML cell/paragraph target** by structural signature (`gridCols`, `widths`, row `gridSpan`/`vMerge`), validated before injection (J.11). Injection **preserves** `tblGrid`/`tcW`/`gridSpan`/`vMerge`/`row height`/`borders`/`shading`/`font`/`alignment` — only `w:t` text inside existing `w:tc` is replaced.

Sources: `DOCX_TEMPLATE_INVENTORY_J.md` (8 tables, 5 sections, 84 media, 7 header/footer), `FORENSIC_REPORT §6`, `FIELD_MAPPING 2.1-2.4`, `CHECKBOX_SPEC` (`w:checkBox 0` plain cells), `FINAL_DOMAIN_CONTRACT`, `FINAL_DATA_DICTIONARY`, `REPORT_DATA_CONTRACT_I` (2.1–2.7), `PIC_DECISION_GATE` + `F2_DECISION_GATE_REPORT` (7 CONFIRM 7 DEFER: B01 SPACER, B02 Jawal, B03 Compiring, B07 OMITTED, B08 O/N, B09 REPRODUCE, B13a REFERENCE)

## Table Signature Key

| Idx | Signature | Verification |
|---|---|---|
| T0 | `gridCols 9` `widths 536/1225/3736/1215/1379/1194/1605/1889/1889` 76 rows | Master — not injected in Plan J (reference only) |
| T1 | `gridCols 4` `widths 563/3686/1982/3505` 77 rows | Grouping — not injected in Plan J |
| T2 | `gridCols 7` `536/3365/1207/1236/1947/224/1221` 14 rows | **Target J.3** — `gridCols 7` + `sh BFBFBF` C5 |
| T3 | `gridCols 4` `564/3419/1384/1458` 15 rows | **Target J.4** — `gridCols 4` + header `Call Duration` |
| T4 | `gridCols 10` `687/3245/1033/856/1205/1191/1437×4/1420` 14 rows | **Target J.5** — `gridCols 10` + `Compiring` headers |
| T5 | `gridCols 16` `536/3372/406/412/…/454/444` 16 rows `gridSpan [1,1,4,8,2]/[1,1,2×7]/O/N` `vMerge` | **Target J.6 PRIMARY** — `gridCols 16` |
| T6 | `gridCols 7` `536/1305/2315/1334/1719/??/808` 11 rows | **Target J.7** — `gridCols 7` |
| T7 | `gridCols 5` `562/1522/2563/2235/2134` 14 rows | **Target J.9** — `gridCols 5` |
| 2.6 | Paragraph hyperlink P086 | `https://pgascom.sharepoint.com/.../Jadwal%20PM%20SIRKOM%202025.xlsx` | **Target J.8** — `REFERENCE` only |

Validator (§J.11) confirms `tblGrid`/`gridCols` before injection; blind index without validation is forbidden.

---

## T2 — Section 2.1 (14×7) — J.3

| Logical Field | XML Target | Source Field | Transformation | Allowed Value | Preservation Rule |
|---|---|---|---|---|---|
| `No.` | T2 R01–R13 C0 `w:tc` empty `No.` | Snapshot order index (1–13) | `String(index)` | `1`–`13` or empty if template leaves blank | Keep `va`/`jc`/`borders`/`font Aptos sz20`; only `w:t` replaced |
| `Alias` | T2 R01–R13 C1 `aliasRaw` | `report_devices.aliasRaw` exact incl. spaces | `STRING exact` | `(REG 1) LAMP_*` exact | Keep `va bottom`/`jc -`/`borders` |
| `Jadwal Rencana Periode Berjalan` | T2 R01–R13 C2 `w:tc` blank | `preventive_schedules.plannedCurrent` raw `STRING` | `STRING raw` or null→empty | `YYYY-MM-DD` or `null→""` | Keep `tcW 620 pct`/`jc center`/`b false` |
| `Jadwal Realisasi Periode Berjalan` | T2 R01–R13 C3 | `realizedCurrent` raw | `STRING raw` | same | Keep `tcW 635 pct` |
| `Keterangan` | T2 R01–R13 C4 | `description` | `STRING` | free text or `""` | Keep `tcW 1000 pct`/`va center` |
| *(spacer)* C5 `BFBFBF w=115` | T2 R00 C5 header `txt="" sh BFBFBF` + R01–R13 C? gray | — (no source field) | — | `""` always | **B01 SPACER — CONFIRM**: preserve `sh=BFBFBF w=115 pct` verbatim, never delete `gridCol` 224, never invent column |
| `Jawal Rencana Periode Berikutnya` | T2 R01–R13 C6 | `plannedNext` raw | `STRING raw` `SOURCE_TEXT Jawal` | date or `""` | Keep `tcW 627 pct`; header `Jawal` preserved (B02) |

**Order:** snapshot `subscribeNumberRaw` asc → already 13 LAMP sorted (`0000163`→`0000176` gap). All `planned*/realized` are `null` in safe subset → empty `w:t` (valid).

---

## T3 — Section 2.2 (15×4) — J.4

| Logical Field | XML Target | Source | Transformation | Allowed | Preservation |
|---|---|---|---|---|---|
| `No.` | T3 R01–R13 C0 | index | `String(i+1)` or empty | `""`/`1`–`13` | Keep `w 413`/`va -`/`jc -` |
| `Alias` | T3 R01–R13 C1 | `report_devices.aliasRaw` | exact | `(REG 1) LAMP_*` | Keep `w 2505`/`va bottom` |
| `Subscribe Number` | T3 R01–R13 C2 | `subscribeNumberRaw` STRING | **STRING exact** `0000163` | `^\d{7}$` 7 digits never cast | Keep `w 1014`/`jc center`/`font -` (digits no bold) |
| `Call Duration (Minutes) Periode Saat Ini` | T3 R01–R13 C3 | `call_activities.rawDuration` | `HH:MM:SS` verbatim or `null→""` | `^\d{1,3}:\d{2}:\d{2}$` or `""` | Keep `w 1068`/`jc center` |
| `Total` row | T3 R14 `Total` blank | `totals.totalRaw` / `totalSeconds` | `HH:MM:SS` or `null→""` | `""` if TBD (CALCULATION_RULES §1 TBD vs manual) — **SOURCE_AMBIGUITY** → keep `""` | Keep row |
| `Date-Time Last Contact` | — | — | — | **OMITTED** (B07 A — `Hapus jika tidak ada`) → no column, no `last_contact` typed | No column invented |
| `Note` Total human `1 Jam 41 Menit 54 Detik` P063 | Paragraph after T3 | `totals` candidate | `string or null` | Keep paragraph |

**No 0000175** — 13 rows, gap preserved (B10).

---

## T4 — Section 2.3 (14×10) — J.5 — **BLOCKED, raw/TBD sensitive**

| Logical Field | XML Target | Source | Transformation | Allowed | Preservation |
|---|---|---|---|---|---|
| `Alias` | T4 R01–R13 C1 | `report_devices.aliasRaw` | exact | LAMP_* | Keep `w 1163` |
| `Last Checked Battery Level (%)` | T4 R01–R13 C2 `Last Checked Battery…` conflated | `device_managements.lastCheckedRaw` / `batteryLevelRaw` | **`raw STRING` verbatim** `"-" / ">" / "664" / ""` | `string or null` — **B06 alignment TBD**, header conflation → keep raw, never `"> 664"→664` | Keep `w 370`/`jc center` |
| `Wifi Usage (MB)` | T4 R01–R13 C3 | `wifiCurrentRaw` | `raw STRING` `"-"/"664"/""` | `string or null` — **B04 keeps "-"** | Keep `w 307` |
| `Wifi P-1` | T4 R01–R13 C4 | `wifiPrevRaw` | `raw STRING` | `string or null` — **B12** history vs workbook TBD | Keep `w 432` |
| `Compiring Usage Wifi` | T4 R01–R13 C5 `Compiring Wifi` | `wifiComparisonRaw` | `raw STRING` `">" / "<" / "-" / ""` | `enum [">","<","-",""] or null` — **B03 preserved `Compiring`, B05 enum BLOCKED** | Keep `w 427`/`jc center` |
| `GSM Usage (MB)` | T4 R01–R13 C6 | `gsmCurrentRaw` | `raw STRING` | `string or null` | Keep `w 515` |
| `GSM P-1` | T4 R01–R13 C7 | `gsmPrevRaw` | `raw STRING` | same | Keep `w 515` — **B12** |
| `Compiring Usage GSM` | T4 R01–R13 C8 `Compiring GSM` | `gsmComparisonRaw` | `raw STRING` `">" / "<" / "-"` | `B03/B05` | Keep `w 515` |
| `GSM 80% dari Maximum Quota` | T4 R01–R13 C9 `GSM 80% dari  GB` (truncated) | `gsm80PctRaw` | `raw STRING` `">" / "<" / "-"` | `string or null` — **B13b quota missing, 1024 vs 1000 TBD** | Keep `w 509`/`jc center` |

**Status BLOCKED but generator must not destroy template** — injection writes `raw STRING` verbatim or `""` if null; never numeric `>`, never enum `GT`, never `1024` calc.

---

## T5 — Section 2.4 PRIMARY (16×16) — J.6

| Logical Field | XML Target | Source | Transformation | Allowed | Preservation |
|---|---|---|---|---|---|
| `No.` | T5 R03–R15 C0 `w:tc` empty (vMerge) | index | `String(i+1)` or `""` | `""` if not in snapshot order | Keep `w 275 pct`/`va center`/`jc center`/`b true` header; data rows `va -` |
| `Alias` | T5 R03–R15 C1 | `report_devices.aliasRaw` | exact | LAMP_* | Keep `w 1732 pct`/`va center` |
| `Software → OS → O/N` | T5 R03–R15 C2/C3 `O/N` in gridSpan `[1,1,4,8,2]`/`[1,1,2×7]` R2 `O/N` | `preventive_inspections.softwareOs` store `OK/NOK` | `OK→"O" NOK→"N" null→""` **P077** | Keep `w 209/212`/`jc center`/`va center`/`b false`; **preserve `gridSpan`, `vMerge restart/continue`, `trHeight 237/1304/225`, `tblGrid 536/3372/.../444`, `tcW pct`, `borders single sz4`, `shading`, `font Aptos sz20`, `paragraph w:jc/w:spacing`** |
| `Software → Application → O/N` | T5 R03–R15 C4/C5 | `softwareApp` | same | same | Keep `w 210/212` |
| `Hardware → Camera → O/N` | T5 R03–R15 C6/C7 | `hardwareCamera` | same | same | Keep `w 210/211` |
| `Hardware → LCD → O/N` | T5 R03–R15 C8/C9 | `hardwareLcd` | same | — | Keep |
| `Hardware → Network → O/N` | T5 R03–R15 C10/C11 | `hardwareNetwork` | same | — | Keep |
| `Hardware → Charge → O/N` | T5 R03–R15 C12/C13 | `hardwareCharge` | same | — | Keep `w 211/217` |
| `System → Modulation Check → O/N` | T5 R03–R15 C14/C15 | `systemModulation` | same | — | Keep `w 233/228` |

**PPD: Do not invent 7th param** — structure above is final per forensic (Software 4 / Hardware 8 / System 2). In safe subset `preventive_inspections` not populated → generator writes `""` (empty `w:t`) preserving `PLAIN EMPTY CELLS` mechanism (`w:checkBox 0`, `w:sym 195 not T5`).

**Preservation:** `tblGrid 536/3372/406/412/.../444`, `tcW 275/1732/…`, `gridSpan [1,1,4,8,2]` and `[1,1,2×7]` and `O/N×7`, `vMerge restart` (R0 C0/C1) + `continue` (R1/R2), `trHeight 237/1304/225`, `borders single sz4`, `shading`, `vertical/horizontal alignment`, `fonts`, `paragraph` — **all preserved**, only `w:t` inside data `w:tc` is replaced.

---

## T6 — Section 2.5 (11×7) — J.7

| Logical Field | XML Target | Source | Transformation | Allowed | Preservation |
|---|---|---|---|---|---|
| `No. \| Tanggal \| Alias \| Lokasi \| Anomali \| Solusi \| Status` | T6 R01–R10 empty 10 rows | `corrective_maintenances` 0..N | `STRING`/`DATE`/`null` or keep empty if no data | `""` if no NOK | Keep `gridCols 7` widths `536/1305/2315/1334/1719/??/808`; do not create corrective only because T5 has N (AGENTS §13 optional) |

If no corrective data → **keep 10 empty placeholder rows** as in template (empty `w:tc` with no `w:t`).

---

## 2.6 Paragraph Hyperlink — J.8

| Field | XML Target | Source | Transformation | Preservation |
|---|---|---|---|---|
| `Jadwal dan Realisasi bisa di isi di link sharepoint berikut yaa` + hyperlink `https://pgascom.sharepoint.com/:x:/r/sites/ROSUMBAGUT398/_layouts/15/Doc.aspx?sourcedoc=%7B0A799167-4E61-486A-BB1B-D69BEC2C5E8F%7D&file=Jadwal%20PM%20SIRKOM%202025.xlsx` | Paragraph P085–P086 | `sharepoint_references` `sourceType=REFERENCE` (B13a) | Verbatim hyperlink text + `w:hyperlink` preserved | Keep `w:hyperlink`/`rId`/`w:t` hyperlink formatting |

Do not download/embed external file; `REFERENCE ONLY`.

---

## T7 — Section 2.7 (14×5) — J.9

| Logical Field | XML Target | Source | Transformation | Allowed | Preservation |
|---|---|---|---|---|---|
| `No` | T7 R01–R13 C0 `No` 1–13 | index | `String(i+1)` | `1`–`13` | Keep `w 562` |
| `Alias` | T7 R01–R13 C1 `Alias` | `report_devices.aliasRaw` | exact | LAMP_* | Keep `w 1522` |
| `Evidence Battery` | T7 R01–R13 C2 empty | `evidences.batteryRef` | `STRING` object key or `""` if null | `""` if no file | Keep `w 2563` — do not fabricate image |
| `Evidence WLAN` | T7 R01–R13 C3 | `evidences.wlanRef` | same | same | Keep `w 2235` |
| `Evidence GSM` | T7 R01–R13 C4 | `evidences.gsmRef` | same | same | Keep `w 2134` |

If `evidences` not populated (safe subset) → `""` empty `w:t`; no fake `object_key`/`media` count change unless evidence uploaded.

---

## Photo Pages (word/media 84) — not injected

`word/media` 84 images (PNG/JPEG) are header/footer/logos + photo pages outside T7 — preserved as-is; generator does not alter `word/media` count.

---

## Validation Reference (J.11)

Before injection validator checks: `tblCount 8`, `tblRowCounts [76,77,14,15,14,16,11,14]`, `sectCount 5`, `pbCount 5`, `tblGrid[5] 16 cols 536/3372/.../444`, `gridSpan/vMerge/tcW/trHeight/borders/shading` for T5 unchanged. After generation the same checks + `no 0000175` + `Jawal/Compiring/O/N` preserved + `source hash`/`generated hash` recorded.

## Traceability

`FORENSIC_REPORT §6` grids/`BFBFBF`/`gridSpan`, `FIELD_MAPPING 2.1-2.4`, `CHECKBOX_SPEC` (`w:checkBox 0`), `CONFLICT_LOG` 75 vs 76, `CALCULATION_RULES` TBD, `AGENTS §5/§6/§7/§11/§15/§17/§24`, `PIC_SIGNOFF_QUESTIONNAIRE` 7 CONFIRM + 7 DEFER (F2.1 14 detail Status OK), `REPORT_DATA_CONTRACT` + `FINAL_DOMAIN_CONTRACT` (2.1–2.7).
