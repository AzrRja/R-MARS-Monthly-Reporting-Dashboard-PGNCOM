# PIC_DECISION_GATE — R-MARS (PLAN F)

**DECISION / CLARIFICATION ONLY — NO IMPLEMENTATION — NO MIGRATION — NO APPLICATION CODE — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 | Phase: PLAN F

Sources (authoritative, unchanged — `LastWriteTime` 10/1 04:24 verified):
- `MONTHLY REPORT REGION I AREA LAMPUNG September.docx` 6,763,476 bytes — `word/document.xml` 3,391,904 bytes, 134 ZIP parts, 84 `word/media`, 5 `sectPr`, 8 tables (T0 76×9, T1 77×4, T2 14×7, T3 15×4, T4 14×10, T5 16×16 PRIMARY, T6 11×7, T7 14×5)
- `Database_Perangkat_Radio_POC_PGN.xlsx` 2 sheets (`Rekapitulasi Perangkat` A1:I80, `Grouping & Channel Radio`)
- `Rekapitulasi_Perangkat_Radio_POC.csv` 75 rows
- `Rekapitulasi_Grouping_Channel_POC.csv` 76 rows
- `Database_Perangkat.pdf` 7 pages, `Microsoft® Word LTSC`, author `Yopi Marjuki`
- `surat izin masuk installasi.pdf` 1 page, Page 25 of 26, same creator
- Plan C/D/E artifacts: `FORENSIC_REPORT.md`, `FIELD_MAPPING_2.1-2.4.md`, `CONFLICT_LOG.md`, `CHECKBOX_SPEC.md`, `DATA_DICTIONARY.md`, `DATA_CONFLICT_POLICY.md`, `ALIAS_MATCHING_RULES.md`, `CALCULATION_RULES.md`, `BLOCKER_REGISTER.md` (B01–B13), `DOMAIN_MODEL.md`, `DATABASE_SCHEMA_PROPOSAL.md`, `REPORT_DATA_CONTRACT.md`, `PRISMA_READINESS.md`

> Do not replace source evidence with assumption. If source does not establish an answer → **TBD / PIC_REQUIRED**. Never silently normalize or correct `Jawal`, `Compiring`, `MDN_SECURITY_GLUGUR`, `MDN_ KOORD`, `BTM_ OMM`, `SKU`, `SKUD`, `0000175` gap. Preserve `SOURCE_VALUE` → `NORMALIZED_VALUE` → `MATCHING_VALUE` separately (Policy Rule 2).

Cross-reference note: `BLOCKER_REGISTER.md` IDs are authoritative (B01=T2 C5 `BFBFBF` 115 pct, B02=`Jawal`, B03=`Compiring`, B04=`-`, B05=`>/ <`, B06=`664/741`, B07=Last Contact, B08=O/N, B09=`BFBFBF` shading, B10=0000175, B11=SKU/SKUD, B12=P-1, B13=SharePoint+80% quota). Prompt PLAN F §4 lists B01 as `Jawal` and B02 as C5 — same two blockers in swapped order; both are covered below.

---

## 0. Non-Negotiable Rules Compliance

- No `schema.prisma`, migration, SQL, PostgreSQL table, NestJS module/service/controller, TypeScript domain implementation, DOCX template, DOCX generator, UI, or API endpoint is created in this phase — only this decision record and its annexes.
- No semantics are guessed. Every `TBD` below states what forensic evidence **does not** establish.
- All 13 blockers remain auditable to ZIP/XML forensic, XLSX/CSV/PDF row evidence, or AGENTS open question.

---

## 1. Blocker-by-Blocker Decision Records

### B01 — T2 C5 Empty Column Header — `BFBFBF` 115 pct — Spacer vs Field

**Source Evidence (exact):**
- `FORENSIC_REPORT §6 TABLE 2` R00 C5: `txt='' sh=BFBFBF w=115(pct) va=- jc=center sz=20 b=true font=Aptos`, `tblGrid` 7 widths `['536','3365','1207','1236','1947','224','1221']` — 7 physical `gridCol`, `tblW 5000 pct`, `tblBorders single sz4`, `tblLook 04A0`, `docx` 7 cols = 7 logical cols. Data rows R01–R13 each have 3 `docx` cells (C0 empty No., C1 alias, C2 gray spacer `sh=BFBFBF w=115`) with `BFBFBF` 115 pct repeated.
- `FIELD_MAPPING 2.1`: `*(empty column header) — SOURCE_AMBIGUITY: possible merged cell split; xml grid 7 but header C5 blank`.
- Visual: `115` is `tcW w=115 type=pct` (column width 1.15% of table), **not** a cell value `115%`. No `w:t` with `115%` exists in T2.

**What source does NOT establish:**
- Whether C5 is a legacy visual spacer (decorative vertical gray bar between `Keterangan` and `Jawal…`) or a truncated field (e.g., `Keterangan` split).
- No neighboring column value explains C5; all 13 data rows leave it empty gray.

**PIC Questions (must confirm, not infer):**
1. Is T2 C5 (`BFBFBF` 115 pct) a deliberate spacer to reproduce exactly in generated reports, or should the generated template collapse it (6-column table)?
2. If it is a spacer, should `DATABASE_SCHEMA_PROPOSAL` keep `preventive_schedules` at 5 data columns + FK and ignore C5?
3. If it is a field, what is its header and type?

**Options:**
- A (preserve): Keep `SOURCE_TEXT=""` empty header, reproduce gray 115 pct spacer in generator via `tblGrid`/`tcW`/`shd` fidelity (`AGENTS §11.6`). Schema ignores C5.
- B (field): Define new `schedule.*` column — not evidenced.
- **Proposed handling:** **Option A (spacer, preserve raw)** — exclude from schema; generator reproduces shading/width if PIC confirms fidelity requirement. Do not add typed column.

**Schema Impact:** `preventive_schedules` column count is **BLOCKED** if B01 unresolved; DDL would be wrong if C5 is field.

**Status:** **TBD / PIC_REQUIRED — OPEN**

---

### B02 — `Jawal` Typo — `Jawal Rencana Periode Berikutnya` (T2 R00 C6)

**Source Evidence:**
- `FORENSIC_REPORT T2 R00 C6 txt='Jawal Rencana Periode Berikutnya'` — exact verbatim, `b=true` Aptos sz20.
- `FIELD_MAPPING 2.1`, `DATA_DICTIONARY §D`, `BLOCKER_REGISTER B02` all `SOURCE_TEXT="Jawal"`; `NORMALIZED_INTERPRETATION="Jadwal"` is **INFERRED**, not source.
- `CONFLICT_LOG` does not list `Jawal` as conflict — single source (DOCX T2).

**What source does NOT establish:**
- Whether PIC considers `Jawal` a typo to correct in generated DOCX or a literal to preserve for fidelity.
- No business glossary defines `Jawal` vs `Jadwal`.

**PIC Questions:**
1. Should generated reports preserve `SOURCE_TEXT="Jawal"` exactly (fidelity to official template), or render `Jadwal`?
2. Should the canonical database column be named `planned_next` with `source_text="Jawal"` stored separately, or `jawal_planned_next` literal?
3. Should the editable DOCX master template (`AGENTS §11.2`) be corrected to `Jadwal` going forward, and existing reports keep hash-versioned `Jawal` template?

**Proposed handling:** Store `source_text="Jawal"` + `canonical_candidate="Jadwal"` (INFERRED) as separate. Database column `planned_next` (typed `DATE` or `STRING` TBD) with comment `SOURCE_TEXT Jawal`. Generator default preserves `Jawal` until PIC approves correction; then versioned template swap. Never silent-correct.

**Schema Impact:** Naming only; typed status blocked by date vs string TBD (see §2).

**Status:** **TBD / PIC_REQUIRED — OPEN** (typo preserved as SOURCE_VALUE)

---

### B03 — `Compiring` Typo — `Compiring Usage Wifi` / `Compiring Usage GSM` (T4 R00 C5/C8)

**Source Evidence:**
- `FORENSIC_REPORT T4 R00 C5 txt='Compiring Usage Wifi'`, C8 `txt='Compiring Usage GSM'` — verbatim, sz20 bold, `va=-`.
- `FIELD_MAPPING 2.3`, `DATA_DICTIONARY §F`, `CALCULATION_RULES §2–3` all `SOURCE_TEXT="Compiring"`; `NORMALIZED="Comparing"` is INFERRED.

**What source does NOT establish:**
- That intended term is `Comparing` — inferred from English, not evidenced in template glossary.
- No business rule defines whether `Compiring` affects column semantics.

**PIC Questions:** Same pattern as B02 — preserve `Compiring` literally in generated header or render `Comparing`? Should canonical fields be `wifi_comparison`/`gsm_comparison` with `source_text` preserved?

**Proposed handling:** Keep `source_text="Compiring"` + `canonical="Comparing"` INFERRED. Columns `wifi_comparison_raw` / `gsm_comparison_raw` (STRING `>/</-/blank`) with documentation `SOURCE_TEXT Compiring`. No typed `GT/LT` until B05 resolved.

**Status:** **TBD / PIC_REQUIRED — OPEN**

---

### B04 — `-` Semantics — `"-"` in T4 Data Cells (R09–R13) and IMEI `"-"`

**Source Evidence:**
- `FORENSIC_REPORT T4` R01 `> <`, R09–R13 `"-"` under `GSM 80%` / comparison cols; data rows mix `"-"`, `">"` , `"<"`, blank, and R02 numeric `664`/`741`.
- `FIELD_MAPPING 2.3`: Values `"-", ">", "<"` mixed; `"-"` semantic unknown.
- `DATA_DICTIONARY §F` RAW table: `"-"` → `N/A / not measured / null ?` = **UNRESOLVED**.
- `devices.imei_1/2` in XLSX/CSV shows `"-"` for VM580D/PNC360s second slot; PDF same.

**What source does NOT establish:**
- Whether `"-"` means `null` (not measured), `0`, `N/A` (not applicable, e.g., VM580D has no IMEI), or placeholder for "not yet filled".
- Per-column meaning may differ (IMEI `"-"` ≠ wifi `"-"`).

**BAD (guessing):** "`-` obviously means unavailable." 
**GOOD (auditable):** "Source contains `"-"` in T4 R09–R13 and IMEI. Forensic evidence does not establish whether this represents unavailable, not measured, zero, or another state. PIC confirmation is required."

**PIC Questions (per column):**
1. For `imei_1/2` `"-"` → should canonical be `null` (typed nullable STRING) with `raw_value="-"` preserved?
2. For `T4 Battery/Wifi/GSM` numeric columns `"-"` → `null` or `0` or string `"-"` in `raw_*`?
3. For `GSM 80%` `"-"` → `null` / `false` / `"-"`?

**Proposed handling:** **Keep `raw_* STRING` verbatim `"-"`**; add `parsed_*` nullable typed (INTEGER/BOOLEAN) that remains `null` until PIC decides per-column mapping. Calculations treat `"-"` as **not a number**, not `0`. Never coerce `"-"`→`0`.

**Schema Impact:** All `device_managements.*_raw` must stay `STRING` + nullable; `parsed_*` is `BLOCKED` typed.

**Status:** **TBD / PIC_REQUIRED — OPEN**

---

### B05 — `>` / `<` Semantics — `Compiring` and `GSM 80%` Symbols

**Source Evidence:**
- `FORENSIC_REPORT T4` R01–R13 contain only symbols `">"` / `"<"` / `"-"` in comparison/80% columns; numerics only in R02 (`664`/`741`). No legend defines `>` vs `<`.
- `CALCULATION_RULES §2–3` candidate formula: `current vs prev → ">" if current>prev else "<"`; §4 candidate: `current >= quota*0.8*1024 → ">"` else `"<"`. Both are **INFERRED**, not evidenced.
- Template has no formula footnote.

**What source does NOT establish:**
- Whether `>` means `current > previous period` (`P-1`), `current > threshold`, or `current > quota`.
- Whether `GSM 80%` column reuses same `>`/`<` vs a boolean `exceeds_80`.

**PIC Questions:**
1. Confirm rule for `Compiring Usage Wifi/GSM`: is it `current vs P-1` comparison (`>` = increased, `<` = decreased, `=` not observed)?
2. Confirm rule for `GSM 80% dari Maximum Quota GB`: is it `current >= max*0.8` ? What is `max` source (contract? device plan?) and unit (`1024` vs `1000` MB/GB)?
3. How should `"-"` and blank be rendered when inputs missing?

**Proposed handling:** Keep `wifi_comparison_raw`/`gsm_comparison_raw`/`gsm_80pct_raw` as **STRING `">"/"<"/"-"/blank` verbatim**. Add `wifi_comparison`/`gsm_comparison` enum `GT/LT/EQ/UNKNOWN` as **CANDIDATE BLOCKED** until rule confirmed. Do not hard-code `CALCULATION_RULES` formulas.

**Schema Impact:** Comparison columns remain `STRING raw` + nullable enum; generator cannot compute.

**Status:** **TBD / PIC_REQUIRED — OPEN** (critical path for `device_managements`)

---

### B06 — `664` / `741` Alignment — T4 R02 Numeric Placement

**Source Evidence:**
- `FORENSIC_REPORT T4 R02` cells: C2 `txt='664'`, C3 `txt='741'`, C4 `'<'`, C5 `'<'` — with `tblGrid` widths `687/3245/1033/856/1205/1191/1437/1437/1437/1420` and `docW` per cell `vat bottom/center`. Data rows R01 (`> <`), R02 (`664 741 < <`) — evidence suggests R02 numerics sit under `Wifi Usage` / `Wifi P-1`, but header `Last Checked Battery Level (%)` conflates two concepts (`DATA_DICTIONARY §F`).
- No workbook in `05-device-management/` to cross-check column mapping.

**What source does NOT establish:**
- Whether `664` is `Battery Level (%)`, `Last Checked` date code, or `Wifi Usage (MB)` shifted due to sparse template.
- Correct typed column for `664`.

**BAD:** Assume `664` is Wifi. **GOOD:** "Source contains `664`/`741` in T4 R02 C2/C3. Header evidence (`Last Checked Battery Level (%)`) conflates two concepts. Forensic does not establish which canonical field contains `664`. Example workbook required."

**PIC Questions:**
1. Provide one real Device Management workbook row mapping `Last Checked | Battery Level (%) | Wifi Usage (MB) | Wifi P-1 | Wifi Comparison | GSM …` to pin `664`/`741` correctly.
2. Confirm `Last Checked` type: is it `DATE` (e.g., day) or part of battery header?
3. Until then, should imports keep `raw_*` verbatim and defer `parsed_*`?

**Proposed handling:** **Preserve all T4 cells as `raw_* STRING` verbatim**; do not assign `664` to typed `wifi_current_parsed`. Add comment `B06 alignment TBD`.

**Schema Impact:** Any typed `INTEGER` assignment to wifi/battery is **BLOCKED** — risk of import corruption.

**Status:** **TBD / PIC_REQUIRED — OPEN** (needs example workbook)

---

### B07 — Last Contact — Heading says `Call Duration dan Date-Time Last Contact` but Table 3 has 4 cols only

**Source Evidence:**
- `FIELD_MAPPING 2.2` section title `Call Duration dan Date-Time Last Contact ( DIISI SESUAI AREA MASING) * Hapus jika tidak ada di lokasi.` (P060). `FORENSIC_REPORT TABLE 3` 15×4 grid `564/3419/1384/1458` — headers `No. | Alias | Subscribe Number | Call Duration (Minutes) Periode Saat Ini` — 4 columns, no `Last Contact`.
- `DATA_DICTIONARY §E` `(implicit) Last Contact datetime` → `SOURCE_AMBIGUITY`.
- 13 `HH:MM:SS` durations `00:00:08`…`01:26:00` plus Note P063 human total `1 Jam 41 Menit 54 Detik`.

**What source does NOT establish:**
- Whether this template version omitted `Last Contact` column (section is `* Hapus jika tidak ada di lokasi.`), combined it with Duration, or moved it to another table/section.
- Format of Last Contact (`YYYY-MM-DD HH:mm`?) and whether `IMPORTED` from POC.

**PIC Questions:**
1. Is `Last Contact` required in Lampung reports, or intentionally omitted in September version?
2. If required, what is its format, time zone, and source system (POC API vs manual)?
3. If omitted, should `call_activities.last_contact` remain `TBD` candidate and not generated?

**Proposed handling:** Keep `last_contact` as **TBD CANDIDATE** `DATETIME nullable` — do not add required column. Generator input contract marks it `TBD`; reports without it remain valid if PIC says omittable per area.

**Schema Impact:** `call_activities.last_contact` is **BLOCKED** (do not add typed column).

**Status:** **TBD / PIC_REQUIRED — OPEN**

---

### B08 — O/N Semantics — T5 Header `O`/`N` vs Store `OK`/`NOK`; Data Rows Empty

**Source Evidence:**
- `FORENSIC_REPORT T5` 16×16: R0 `gridSpan [1,1,4,8,2]` Software/Hardware/System h237 `vMerge restart`, R1 `[1,1,2×7]` OS/App/Camera/LCD/Network/Charge/Modulation h1304, R2 `O/N ×7` alternating `O N` h225. 13 data rows R03–R15 empty (zero `w:t`).
- `CHECKBOX_SPEC §1–3`: `w:checkBox 0`, `w:checked 0`, `w:sym 195` (not in T5), `w:drawing 64` (header logos), `U+2610 1` not in T5 → **Mechanism: PLAIN EMPTY CELLS**, not controls. Three header rows are typographic labels, not state.
- `FIELD_MAPPING 2.4` Note P077 `O = OK, N = NOK`.

**What source does NOT establish:**
- That graphical rendering must be `O/N` letters (template) vs `☐/☑` checkbox symbols.
- Whether `NOK` must auto-create a `corrective_maintenances` row (AGENTS §13 says optional, not auto, unless PIC confirms).

**PIC Questions:**
1. Confirm storage is `OK`/`NOK` (app) rendered as `O`/`N` letters in DOCX (not graphical checkbox). Or should generator use Wingdings/Unicode `☐/☑`?
2. Confirm NOK linkage: is Corrective Maintenance created automatically when any inspection is `NOK`, or only when user explicitly creates it?

**Proposed handling:** Storage `OK | NOK | TBD(null)` per `preventive_inspections` 7 params — **READY_WITH_CAVEATS** (storage confirmed). Rendering: default `OK→"O" NOK→"N"` per P077; graphical alternative is display-only TBD. NOK→corrective is **optional** until PIC says auto.

**Schema Impact:** Enum `InspectionStatus` ready as `STRING` check constraint; not blocked.

**Status:** **TBD (rendering & linkage) / STORAGE READY — OPEN with caveat**

---

### B09 — `BFBFBF` Shading & Width Fidelity

**Source Evidence:**
- `FORENSIC_REPORT` T2 C5 `sh=BFBFBF` (gray) `w=115 pct`; T5 headers inherit `TableGrid` with no per-cell `shd` (CHECKBOX_SPEC R02 all `sh=-`). `BFBFBF` appears due to spacer C5 gray fill.
- `AGENTS §11.6` preserve header/footer/logos/typography/table structure/page breaks/margins/image placement/numbering — suggests fidelity includes shading/borders/fonts.

**What source does NOT establish:**
- Whether `BFBFBF` is master template style (e.g., `E8F3EE` vs `BFBFBF` header) or incidental gray spacer.
- If fidelity requires reproducing exact `BFBFBF` gray per `w:shd w:fill`.

**PIC Questions:**
1. Must generated DOCX reproduce exact header shading (`BFBFBF` or `E8F3EE`) and `tblGrid` widths per `FORENSIC_REPORT`?
2. Is spacer C5 shading part of required fidelity, or can table be collapsed without gray column?

**Proposed handling:** `DATABASE_SCHEMA_PROPOSAL` not blocked (visual, not DDL). Generator proposal preserves `tblGrid`/`tblBorders`/`shd` per forensic until PIC waives. Mark `TBD / PIC_REQUIRED`.

**Status:** **TBD / PIC_REQUIRED — OPEN (fidelity, not DDL blocker)**

---

### B10 — Missing Subscribe `0000175` — 13 LAMP Aliases vs Gap

**Source Evidence:**
- `CONFLICT_LOG §2 #7`: CSV has `0000174` (`LAMP_SEC_SKUD-1` `24508A0716`) then `0000176` (`LAMP_SECURITY` `24508A0231`), gap `0000175` missing. XLSX same 75; DOCX T2–T7 all have 13 Lampung aliases (no `LAMP_SEC_SKUD-2` beyond `LAMP_SEC_SKUD-1`). PDF Page 6 shows 71–76 with 75 missing.
- Counts: XLSX device 75, CSV 75, DOCX T0 76x9 header+75, grouping CSV 76, DOCX T1 77x4 header+76.

**What source does NOT establish:**
- Whether device `0000175` / `LAMP_SEC_SKUD-2` was retired, deleted, or never provisioned — do not invent row (Policy Rule 5).
- Whether gap is intentional.

**PIC Questions:**
1. Confirm if `LAMP_SEC_SKUD-2` / `0000175` is retired — should reports have 13 Lampung rows (current) not 14?
2. Should `devices.subscribe_number` eventually have `@@unique` after gap is declared intentional, or remain without unique until full dedup?
3. Should `LAMP_SEC_SKUD-2` be added later as new master row, or gap kept?

**Proposed handling:** Keep 13 Lampung rows; do not auto-fill 0000175. Unique on `subscribe_number` stays **NOT_SAFE_TO_UNIQUE** until PIC confirms gap is intentional and no duplicate subscribe exists.

**Schema Impact:** Unique constraint **BLOCKED**.

**Status:** **TBD / PIC_REQUIRED — OPEN**

---

### B11 — `SKU` vs `SKUD` — `Lokal Offtake SKU` Truncated vs Alias `LAMP_OFFTAKE_SKUD-1`

**Source Evidence:**
- `CONFLICT_LOG §2 #11`: grouping CSV / PDF Page 6 Grouping Channel shows `Lokal Offtake SKU` (truncated) vs alias `LAMP_OFFTAKE_SKUD-1` `LAMP_OFFTAKE_SKUD-2` `LAMP_SEC_SKUD-1/2`. `ALIAS_MATCHING_RULES §4` lists `SKU→SKUD` as **Unsafe normalization — FORBIDDEN**.
- XLSX device `Lokasi` vs grouping `Lokasi` differ in granularity.

**What source does NOT establish:**
- Whether canonical location is `SKU` (abbreviation for Sekampung Udik) vs `SKUD`.
- Whether grouping string is truncated due to export width.

**PIC Questions:**
1. Confirm canonical location name: is it `Offtake Sekampung Udik` abbreviated `SKU` or `SKUD`?
2. Should grouping `channel_raw` stay verbatim `Lokal Offtake SKU`, or corrected to `Lokal Offtake SKUD` with `source_text` preserved?

**Proposed handling:** Keep `channel_raw` verbatim `Lokal Offtake SKU` as `SOURCE_TEXT`; add `canonical_location_candidate="Lokal Offtake SKUD"` INFERRED. Never auto-normalize `SKU→SKUD` in join. Unique/normalized matching stays **BLOCKED**.

**Status:** **TBD / PIC_REQUIRED — OPEN** (unsafe normalization forbidden)

---

### B12 — `P-1` Source — `Wifi P-1` / `GSM P-1` History Missing (`05-device-management/` Empty)

**Source Evidence:**
- `FIELD_MAPPING 2.3` `Wifi Usage (MB) P-1` / `GSM Usage (MB) P-1` as `CALCULATED/AUTO (history)`.
- `DATA_DICTIONARY §F`, `CALCULATION_RULES §6`: `wifi_prev`/`gsm_prev` retrieval = previous `report_devices` snapshot lookup is **candidate**, not proven. Folder `05-device-management/` contains only `.gitkeep` — no workbook.
- No XLSX sheet provides P-1.

**What source does NOT establish:**
- Whether `P-1` is fetched from previous `reports` snapshot (AGENTS §12: `Previous-period (P-1) values when stored`) or supplied via new workbook per period.

**PIC Questions:**
1. Should `P-1` be auto-populated from previous report's `device_managements` for same `alias` when generating new report?
2. Or will staff supply `P-1` workbook each period to import?
3. Provide one example P-1 workbook to pin column mapping (see B06).

**Proposed handling:** `wifi_prev_raw`/`gsm_prev_raw` remain **CANDIDATE** `STRING` nullable from history lookup; not required. Typed `parsed` is blocked. Schema keeps `raw_*`.

**Status:** **TBD / PIC_REQUIRED — OPEN**

---

### B13 — SharePoint Schema + GSM 80% Quota — URL Only, No File

**Source Evidence:**
- `FORENSIC_REPORT §4`: 5 `sectPr`, but schedule data missing in DOCX. Paragraphs P084–P086: `Jadwal dan Realisasi bisa di isi di link sharepoint berikut` + URL `https://pgascom.sharepoint.com/:x:/r/sites/ROSUMBAGUT398/…/Jadwal%20PM%20SIRKOM%202025.xlsx&action=default` (with GUID `{0A799167-…}`).
- `DATA_DICTIONARY §I` classification `REFERENCE / EXTERNAL_SOURCE` — `TBD` whether `IMPORTED`.
- `CALCULATION_RULES §4`: GSM 80% header truncated `GSM 80% dari  GB` (missing quota GB value); formula `quota_gb*1024*0.8` or `*1000` is INFERRED; quota source not in DOCX/PDF/XLSX/CSV.

**What source does NOT establish:**
- Columns/format of `Jadwal PM SIRKOM 2025.xlsx` (planned/realized dates, per device?).
- Quota `max GB` value for 80% (contract? device plan?), conversion factor (`1024` vs `1000`), and threshold rendering (`>` vs boolean).

**PIC Questions:**
1. Is SharePoint XLSX an `IMPORTED` source to parse into `preventive_schedules`, or a `REFERENCE` external link only?
2. Provide one exported `Jadwal PM SIRKOM 2025.xlsx` sample (columns, date format) if imported.
3. Where is `gsm_max_quota_gb` defined per device/contract, and should 80% be `current >= quota*0.8`?

**Proposed handling:** `sharepoint_references` stays **REFERENCE/EXTERNAL_SOURCE** (URL + display text only). `gsm_quota_gb`/`is_80pct_exceeded` remain **TBD** `STRING/BOOLEAN nullable` raw symbols only.

**Status:** **TBD / PIC_REQUIRED — OPEN**

---

## 2. Typed vs Raw Classification (Decision Record)

| Field Group | Can Safely Become Typed Column? | Must Remain RAW / STRING / TBD? | Reason |
|---|---|---|---|
| `reports` `report_id/region/area/period_start/end/contract_number/template_version/report_version/status/generated_at/created_at` | **YES** typed (`DATE`/`STRING`/`DATETIME`/`ENUM`) | — | Custom period, `template_version` hash vs `report_version` inc separation is CONFIRMED (AGENTS §11.4); not blocked |
| `devices` `device_id/alias_raw/location/radio_type/serial_number/subscribe_number/gsm_number` | **YES** typed (`STRING` exact, `gsm_number` nullable STRING) | — | XLSX/CSV 75 corroborated; 13 LAMP scope confirmed |
| `devices` `imei_1/2` | Typed nullable `STRING` | Keep `raw_value="-"` verbatim alongside `null` canonical — **B04** | `"-"` vs `null` blocked |
| `report_devices` all snapshot copies + `device_id` FK + `snapshot_at` | **YES** (`UUID`, `STRING` copies, `DATETIME`) | — | AGENTS §7 snapshot `reports→report_devices` FK+copy is CONFIRMED |
| `preventive_schedules` `planned_current/realized_current/planned_next/description` | `description` YES (`STRING`); dates typed **TBD** (`STRING` raw + `DATE` parsed candidate) | Keep `raw_* STRING` — `planned_next` `source_text="Jawal"` preserved — **B01/B02/B13** | C5 spacer ambiguous, `Jawal` canonical INFERRED, SharePoint import TBD |
| `call_activities` `raw_duration` / `subscribe_number` | **YES** (`STRING` `HH:MM:SS` `^\d{1,3}:\d{2}:\d{2}$`, `STRING` `^\d{7}$`) | Keep `raw_duration` STRING; `duration_seconds` CANDIDATE  | 13 durations `00:00:08`…`01:26:00` CONFIRMED |
| `call_activities` `last_contact` + `total` | **NO** — remain `TBD` | Must remain `TBD` / nullable candidate | **B07** no column, total `CALCULATED vs MANUAL` TBD |
| `device_managements` all `wifi/gsm` usage + battery + `last_checked` + comparisons + 80% | **NO** — all remain `raw_* STRING` verbatim | Must remain `raw_* STRING` + `parsed_*` nullable + `derived_*` enum **BLOCKED** | **B03–B06, B12, B13** — `Compiring` typo, `"-"`, `>`, `664/741` alignment, P-1, quota all unresolved |
| `preventive_inspections` 7 params (`software_os/app`, `hardware_camera/lcd/network/charge`, `system_modulation`) | **YES** (`ENUM OK/NOK` nullable, storage `OK/NOK` render `O/N`) | Keep `source O/N` as `OK/NOK` mapping — **READY_WITH_CAVEATS** | P077 `O=OK N=NOK` CONFIRMED; B08/B09 are rendering caveats |
| `corrective_maintenances` `date/alias/location/anomaly/solution` | **YES** (`DATE`/`STRING` nullable) | `status` remains `STRING TBD` | T6 11×7 header proven, empty rows ≠ records; `status` values not evidenced |
| `evidences` 3 refs | **YES** (`STRING` object key nullable + `JSON` meta) | — | `EVIDENCE_REFERENCE` logical type CONFIRMED (`AGENTS §10/§14`) |
| `sharepoint_references` | `url`/`display_name` YES (`STRING`); `source_type` TBD | Keep `source_type` `TBD` | **B13** — `REFERENCE` vs `IMPORTED` unknown |
| `permit_attachments` | **YES** (`STRING` key, `STRING` mime PDF/JPG/PNG, `INTEGER` size) | — | Supporting doc 1pp Page 25 CONFIRMED |
| `import_logs`/`conflict_records` | **YES** (`STRING` hash, `INTEGER` counts, `ENUM`) | — | AGENTS §17.7 + Policy Rules 1–8 CONFIRMED |


---

## 3. UNIQUE Constraint Classification

| Field / Constraint | May Safely Become `@@unique` Now? | Status | Reason |
|---|---|---|---|
| `devices.device_id` PK | **YES** | READY | Internal UUID, no conflict |
| `report_devices (report_id, device_id)` composite | **YES** | READY | One snapshot per device per report — AGENTS §7 |
| `reports (area, period_start, period_end)` | **YES with caveat** | READY_WITH_CAVEATS | Prevent duplicate Lampung same range; custom period confirmed |
| `devices.alias` (raw) | **NO** | **NOT_SAFE_TO_UNIQUE — BLOCKED** | CONFLICT_LOG #1–2: `"(REG 1)  MDN_SECURITY_GLUGUR"` double space, `"(REG 1) MDN_ KOORD_JARINGAN"` `␠` after `_`, `"(REG 1) BTM_ OMM"` vs `BTM_OMM` — B10/B11 + spacing conflicts |
| `devices.subscribe_number` | **NO** | **BLOCKED — B10** | Gap `0000175` missing; XLSX/CSV show unique but PDF gap suggests retired device — confirm intentional before unique |
| `devices.serial_number` | **NO** | **BLOCKED** | Needs dedup scan (75 unique in CSV but verify) — per ALIAS_MATCHING_RULES exact-match preview required |
| `devices.gsm_number` | **NO** | NOT candidate | SIM swap possible; not proven unique |
| `devices.imei_1/2` | **NO** | — | VM580D null, PNC360s single `"-"` |

**Policy:** Import must show preview `raw_alias` vs `alias_normalized` vs match status and conflict log (`inserted/updated/skipped/failed` AGENTS §17.7) before any `@@unique` is added (Rules 5–6).

---

## 4. ENUM Classification

| ENUM Candidate | May Safely Become Prisma `enum` Now? | Status | Reason |
|---|---|---|---|
| `InspectionStatus` `OK`/`NOK` (null = `TBD` not inspected) | **YES with caveat** (`enum` + nullable) | READY_WITH_CAVEATS | P077 `O=OK N=NOK` CONFIRMED; graphical `☐/☑` is rendering TBD (B08) |
| `ReportStatus` `DRAFT`/`REVIEW`/`GENERATED`/`ARCHIVED` | **YES with caveat** | READY_WITH_CAVEATS | Pipeline CONFIRMED; workflow TBD (§24) — enum caveat |
| `ImportConflictStatus` `UNRESOLVED`/`RESOLVED` | **YES** | READY | Policy Rules 5–6 |
| `EvidenceType` `BATTERY`/`WLAN`/`GSM`/`PERMIT` | **YES with caveat** | READY_WITH_CAVEATS | AGENTS §14 categories CONFIRMED; mandatory rules TBD |
| `ComparisonOperator` `GT`/`LT`/`EQ`/`UNKNOWN` | **NO** | **BLOCKED — B05** | Symbols `>`/`<` proven, formula `current vs prev` not; `EQ` not observed |
| `GsmQuotaFlag` `ABOVE_80`/`BELOW_80`/`UNKNOWN` | **NO** | **BLOCKED — B13** | Header truncated, quota missing, `1024 vs 1000` TBD |
| `CorrectiveStatus` `OPEN`/`IN_PROGRESS`/`CLOSED`/`DEFERRED` | **NO** | **TBD BLOCKED** | T6 `Status` header but no values evidenced — do not invent |
| `SharePointSourceType` `REFERENCE`/`EXTERNAL_SOURCE`/`IMPORTED` | **NO** | **BLOCKED — B13** | Import vs link unknown |

Keep blocked enums as `STRING` with check constraint candidate until PIC decides.

---

## 5. Prisma Verdict & Gate

**PRISMA = BLOCKED**

**Why:** 11 of 13 blockers remain **OPEN** and blocking typed columns or constraints:
- **Critical path:** `device_managements` (6 blockers B03,B04,B05,B06,B12,B13) prevents any wifi/gsm/comparison/quota column from being promoted beyond `raw_* STRING`. Promoting violates Rules 5–7 (silent loss) and risks import corruption (B06 misalignment `664`/`741` to wrong field).
- `preventive_schedules` blocked by **B01** (C5 spacer) + **B02** (`Jawal`) + **B13** (SharePoint schema).
- `call_activities` blocked by **B07** (Last Contact) for that column + total TBD.
- Uniques blocked by **B10** (gap 0000175) + **B11** (SKU/SKUD) + spacing conflicts.
- Enums blocked by **B05/B13** and Corrective `status`.

**What IS allowed now (design-only):** The domain model is **mature as a design contract** (§5 READY / READY_WITH_CAVEATS entities: `reports`, `report_devices`, `devices` structure, `permit_attachments`, `import_logs`/`conflict_records`, `report_files`/`template_version`, `preventive_inspections` storage). PIC may waive `B08`/`B09` (rendering/fidelity) and parts of `B10`–`B11` for structure only, but not typing or constraints.

**Minimum gate before Prisma phase:** PIC decisions on **B04–B06** (T4 `"-"`/`"> <"`/`664` + `Compiring` canonical) and **B07**/**B13** (Last Contact + SharePoint/80% quota), plus explicit confirmation of B01 (spacer). After those, `device_managements` and `preventive_schedules` can be typed, `@@unique` can be preview-validated, and `CALCULATION_RULES` (§1–4) can be hard-coded (all currently `TBD`).

**STOP.** Do not create `schema.prisma`, migration, SQL, PostgreSQL tables, NestJS modules/services/controllers, TypeScript domain implementation, DOCX template, DOCX generator, UI, or API endpoint. Await PIC sign-off on this gate record.

---

## 6. PIC Confirmation Checklist (Sign-off Required)

For each `TBD / PIC_REQUIRED` below, PIC must return **CONFIRM / CORRECT / DEFER** with source evidence reference. Defer = stays `OPEN` and `BLOCKED`.

| ID | PIC Must Confirm | Expected Answer Format |
|---|---|---|
| B01 | Is T2 C5 `BFBFBF` 115 pct a spacer to reproduce or a field? | `SPACER` / `FIELD: <header>` / `DEFER` |
| B02 | Should generated DOCX preserve `SOURCE_TEXT="Jawal"` or render `Jadwal`? Column name? | `PRESERVE Jawal` / `RENDER Jadwal, column planned_next` / `DEFER` |
| B03 | Should canonical be `Comparing` despite `SOURCE_TEXT="Compiring"`? | `PRESERVE Compiring, canonical Comparing INFERRED` / `DEFER` |
| B04 | Per-column meaning of `"-"` (`null` vs `0` vs `N/A`) for IMEI and T4 wifi/gsm/battery/80%? | `IMEI "-" → null; T4 "-" → null` / `per-column table` / `DEFER` |
| B05 | Rule for `>/ <`: `current vs P-1`? For `GSM 80%`? Threshold? | `Wifi: current vs P-1 → >/< ; GSM 80%: current >= quota*0.8` / `DEFER` |
| B06 | Which canonical field holds `664`/`741` in T4 R02? Provide workbook mapping. | `664=Wifi Current, 741=Wifi P-1` / workbook sample / `DEFER` |
| B07 | Is `Last Contact` required in Lampung September? Format & source? | `OMITTED (Hapus jika tidak ada)` / `REQUIRED: YYYY-MM-DD HH:mm IMPORTED` / `DEFER` |
| B08 | Inspection render `O/N` letters vs `☐/☑`? NOK → auto Corrective? | `RENDER O/N, NOK optional linkage` / `☐/☑ + auto` / `DEFER` |
| B09 | Must generator reproduce exact `BFBFBF` shading / `tblGrid` widths? | `REPRODUCE BFBFBF + tblGrid per FORENSIC §6` / `COLLAPSE spacer` / `DEFER` |
| B10 | Is `0000175` / `LAMP_SEC_SKUD-2` retired (13 Lampung rows correct)? | `RETIRED, 13 rows correct` / `ADD ROW` / `DEFER` |
| B11 | Canonical location `SKU` vs `SKUD` (Sekampung Udik)? | `SKUD` canonical, keep `SKU` raw / `SKU` / `DEFER` |
| B12 | Is `P-1` history lookup from previous report or workbook import? | `HISTORY LOOKUP` / `WORKBOOK IMPORT + sample` / `DEFER` |
| B13 | SharePoint: `REFERENCE` only or `IMPORTED`? Quota `max GB` source & `1024 vs 1000`? | `REFERENCE only now` / `IMPORTED + sample + quota=… GB` / `DEFER` |

All 13 must be answered or explicitly deferred before Prisma readiness can move from `BLOCKED` to `READY_WITH_CAVEATS` / `READY`.

---

## 7. Traceability

Every decision above traces to:
- `FORENSIC_REPORT §6` grid/tblPr (`536/3365/…`, `BFBFBF w=115`, `gridSpan [1,1,4,8,2]`), `word/media` 84, `sectPr` 5, `w:checkBox 0` plain cells.
- `FIELD_MAPPING 2.1–2.4` evidence columns and `SOURCE_AMBIGUITY` / `O=OK` P077.
- `CONFLICT_LOG` counts (XLSX 75 vs CSV 76 `MDN_SECURITY_GLUGUR` double space, `MDN_ KOORD`, `BTM_ OMM`, gap 0000175, SKU/SKUD).
- `CHECKBOX_SPEC` `w:checkBox 0 / w:sym 195 not T5 / U+2610 1 not T5`.
- `CALCULATION_RULES` TBD status for all formulas.
- `AGENTS §5/§6/§7/§11/§15/§17/§24` rules and open questions.

No new source is invented. No source file is modified. `B01` `115` is `tcW w=115 type=pct` width, not a value.

