# IMPLEMENTATION_STATUS_J — R-MARS (PLAN J — DOCX Generation & Template Fidelity Validation)

**SOURCE FILES WERE NOT MODIFIED — TEMPLATE FIDELITY > AUTOMATION COMPLETENESS — PRISMA FULL DOMAIN STAYS NO-GO**

Generated: 2026-10-02 | Phase: PLAN J
Design input: `FORENSIC_REPORT.md` (134 parts, 8 tables, T5 16 cols, 84 media, 5 sectPr), `FIELD_MAPPING_2.1-2.4.md`, `CHECKBOX_SPEC.md` (`w:checkBox 0` plain cells, `w14:checkbox` per T5 data row), `CALCULATION_RULES.md` (all TBD), `DATA_CONFLICT_POLICY.md` (Rules 1–8), `ALIAS_MATCHING_RULES.md`, `FINAL_DOMAIN_CONTRACT.md` (2.1–2.7), `FINAL_DATA_DICTIONARY.md`, `REPORT_DATA_CONTRACT.md`, `AUDIT_H1_REPORT.md` (H.1 PASS — 75/75, 13 LAMP snapshot), `PIC_DECISION_GATE.md` + `F2_DECISION_GATE_REPORT.md` (7 CONFIRM F2.1 normalized, 14 detail Status OK) + `PRISMA_GO_GATE.md` (CONDITIONAL GO), `IMPLEMENTATION_STATUS_G.md` (Plan G raw-only)

Sources unchanged 10/1 04:24: `MONTHLY REPORT REGION I AREA LAMPUNG September.docx` 6,763,476 bytes, `Database_Perangkat_Radio_POC_PGN.xlsx` 2 sheets, CSV 75/76, PDFs 7pp+1pp
DB: `rmars-postgres:5435/rmars_dev` (PostgreSQL 16-alpine), Prisma 6.19.3 valid/generate ok, migration `20261002093120_init_r_mars_raw_only_plan_g`, `reports 1 (LAMPUNG 2026-08-21..2026-09-20)`, `devices 75` (`0000101`…`0000176` gap `0000175`), `report_devices 13` LAMP, `import_logs 1 SUCCESS 75/0/0`, `conflict_records 0`

> Priority: `SOURCE ASLI > FORENSIC > DESIGN > ASSUMPTION`. `115` is `tcW w=115 type=pct` width, not value. `Jawal`/`Compiring`/`SKU`/`alias_raw`/`115` preserved as `SOURCE_TEXT`. `alias_raw` is source-of-truth (`ReportDevice` snapshot FK+copy, AGENTS §7). `0000175` never invented. Blocked TBD (`-`/`>`/`<`/`664`/`P-1`/`quota`) stay `nullable STRING raw`.

---

## 1. Architecture

**Approach: XML-preserving DOCX injection via PizZip + @xmldom/xmldom (no docxtemplater rewrite)**

`docxtemplater` + `pizzip` were installed (`package.json` already had `pizzip 3.3.0` via inventory script; `docxtemplater 3.71.0` + `@xmldom/xmldom 0.9.12` added in Plan J — functionality not previously available for preserving `w:sdt`/`w:tblGrid`/`w:tcW`/`gridSpan`/`vMerge`). Package inspection showed no prior generator implementation to reuse, so new deps are justified per `JANGAN menambah dependency jika functionality sudah tersedia`.

**Separation (per plan):**

```
src/report-generator/
  docx-template.service.ts          // inventory, parse/serialize, findTableBySignature, setCellText/setSdtCheckbox, updatePeriode
  report-generator.service.ts       // generateReportDocx pipeline 1–12
  report-generator.controller.ts    // POST /reports/:id/generate-docx
  report-generator.module.ts        // imports ReportAssemblyModule
  section/
    section-21.service.ts           // T2 14×7 — 13 snapshot devices, alias exact, spacer BFBFBF preserved
    section-22.service.ts           // T3 15×4 — Subscribe STRING leading zero, 0000175 never
    section-23.service.ts           // T4 14×10 — raw/TBD sensitive, only alias, Compiring/ -/>/< / 664/741 / P-1 / quota stay raw
    section-24.service.ts           // T5 16×16 PRIMARY — gridSpan/vMerge/tblGrid preserved, O/N via w14:checkbox
    section-25.service.ts           // T6 11×7 — empty 10 rows preserved
    section-26.service.ts           // 2.6 paragraph hyperlink REFERENCE ONLY (SharePoint)
    section-27.service.ts           // T7 14×5 — 13 devices, evidences empty
  validation/
    docx-structure.validator.ts     // 8 tables, 5 sections, T5 16 cols/13 data rows
    docx-fidelity.validator.ts      // 24 fidelity checks
```

`src/app.module.ts` now imports `ReportGeneratorModule` + `ReportAssemblyModule` (previously 6 modules). `src/report-assembly/` (Plan I) is consumed for `periodLabel` and snapshot validation.

---

## 2. Target Tables (by structural signature, NOT index)

| Idx | Logical | Signature Verified | Rows | Cols | Section |
|---|---|---|---|---|---|
| T0 | Master `1.2` | `gridCols 9` `536/1225/3736/.../1889` | 76 | 9 | Reference only |
| T1 | Grouping `1.3` | `gridCols 4` `563/3686/1982/3505` | 77 | 4 | Reference only |
| T2 | **2.1** | `gridCols 7` `536/3365/1207/1236/1947/224/1221` `tblW 5000 pct` `sh BFBFBF w115` | 14 | 7 | `Jadwal Rencana` — spacer `BFBFBF` preserved (B01) |
| T3 | **2.2** | `gridCols 4` `564/3419/1384/1458` | 15 | 4 | `Call Duration` — `Subscribe STRING 0000163` |
| T4 | **2.3** | `gridCols 10` `687/3245/1033/.../1420` `Compiring` | 14 | 10 | `Device Management` — raw/TBD |
| T5 | **2.4 PRIMARY** | `gridCols 16` `536/3372/406/.../444` `gridSpan [1,1,4,8,2]/[1,1,2×7]/O/N` `vMerge 143` | 16 | 16 | `Preventive Inspection` — 7 params |
| T6 | **2.5** | `gridCols 7` `536/1305/2315/.../808` | 11 | 7 | `Corrective` — 10 empty rows |
| T7 | **2.7** | `gridCols 5` `562/1522/2563/2235/2134` | 14 | 5 | `Foto Dokumentasi` — 13 LAMP |

Validator confirms `tblGrid` before injection; blind index is not used.

- **J.1:** `bahan/11-referensi/DOCX_TEMPLATE_INVENTORY_J.md` — SHA256 `e3d541…`, 8 tables, 5 sections, 84 media, 7 header/7 footer, T5 signature `[1,1,4,8,2]`/`[1,1,2×7]`/`O/N`
- **J.2:** `bahan/11-referensi/DOCX_INJECTION_MAP_J.md` — explicit cell/paragraph targets per section with `source field / transformation / allowed value / preservation rule` (e.g., T5 `O→OK N→NOK` via `w14:checked`)

---

## 3. Sections 2.1–2.7

| Section | Status | Implementation | Validation |
|---|---|---|---|
| **2.1** (T2 14×7) | **READY** | 13 snapshot devices (`report_devices` ordered `subscribeNumberRaw asc`), `aliasRaw` exact via `setCellText` on `w:tc` / nested `w:sdt>w:tc`, No. `1–13` | 13 rows, `alias exact`, `no 0000175`, order preserved, `BFBFBF`/`w115` untouched, `Jawal` header untouched |
| **2.2** (T3 15×4) | **READY** | 13 rows, `Subscribe STRING` `"0000163"` via `w:tc` `w:w 1014`, leading zero preserved, `Call Duration HH:MM:SS` left `""` (safe subset has no duration data), Total `""` (SOURCE_AMBIGUITY), Last Contact **OMITTED** (B07) | 13 rows, `STRING`, `no 0000175`, `HH:MM:SS` regex, Last Contact no column invented |
| **2.3** (T4 14×10) | **BLOCKED raw** | Only `Alias` injected; numeric `"-"/">"/"<"/"664"/"741"/P-1/quota` left as raw `""` or existing `> <` verbatim — no enum `GT`, no `1024` calc | Status `BLOCKED` but template not destroyed |
| **2.4** (T5 16×16) **PRIMARY** | **READY** | 16 physical/logical, `tblGrid`/`tcW`/`gridSpan`/`vMerge`/`row height`/`borders`/`shading`/`font`/`alignment` preserved; data rows R03–R15: `Alias w:tc` exact + 14 `w:sdt` each with `w:tc` + `w14:checkbox w14:checked 0/1` (unchecked `false` for empty in safe subset) | 16 cols, 13 data rows, `gridSpan [1,1,4,8,2]/[1,1,2×7]`, `vMerge 143`, `tblGrid`/`tcW` unchanged |
| **2.5** (T6 11×7) | **READY** | Placeholder 10 empty rows preserved — **no** corrective rows created because T5 has all `N` unchecked (AGENTS §13 optional, not auto) | 10 empty rows |
| **2.6** (paragraph) | **READY** | SharePoint `w:hyperlink` preserved, `sourceType REFERENCE` (B13a) — no download/embed, no fake attachment | `REFERENCE ONLY` |
| **2.7** (T7 14×5) | **READY** | 13 LAMP alias + No. `1–13`, evidence Battery/WLAN/GSM left `""` (no fake `object_key`) | 13 rows, `no fake evidence` |

All `Jawal`/`Compiring`/`-`/`>`/`<`/`P-1`/`664`/`741`/`SKU` → preserved as `SOURCE_TEXT`/`raw` (not semantic). No `0000175` device. SharePoint `REFERENCE ONLY`.

---

## 4. Generation Pipeline (J.10)

`ReportGeneratorService.generateReportDocx(reportId)` steps 1–12:

1. Load `report` by id
2. Load `reportDevices` snapshot (`orderBy subscribeNumberRaw asc`)
3. Run `ReportAssemblyService.assemble(reportId)` + `validation.passed` check (`period`/`snapshot 13`/gap/`STRING` etc.)
4. Load `word/document.xml` via `PizZip` from template SHA256 `e3d541…`
5. Validate template structure (`DocxStructureValidator` — `tblCount 8`/`sectCount 5`/grids)
6. Update `Periode: … s.d. …` paragraph (`Periode: 21 Agustus 2026 s.d. 20 September 2026`)
7. Inject `S21`–`S27` via `gridCols`+`expectedRows` signature (XML-preserving)
8. Preserve XML (`tblGrid`/`tcW`/`gridSpan`/`vMerge`/`row height`/`borders`/`shading`/`font`/`alignment`/`numbering`/`styles`/`headers/footers`/`images`/`page breaks`)
9. Save `generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx` (no overwrite of original template)
10. Calculate SHA256 `1bbd75d53a32…`
11. Run `DocxStructureValidator` + `DocxFidelityValidator` (24 checks)
12. Save `ReportFile` metadata **only if** `postValid.passed && fidelity.passed` → `report_files ReportFile cmuuoa9j600017ko4bjcs02w0` `DOCX` `objectKey=generated/...` `templateVersion=e3d541…` `fileSize`

`scripts/generate_plan_j.js` is the standalone runner for the same pipeline (used to produce the validated artifact before NestJS wiring).

---

## 5. Structural Validation (J.11)

`scripts/validate_generated_docx.js` — 24 checks, **all PASS**:

- DOCX valid ZIP, `document.xml` exists, `tblCount 8` (`76,77,14,15,14,16,11,14`), `sectCount 5`, `page breaks 5`, `media 84`, `header 7 footer 7`, `T5 16 cols`/`tblGrid`/`gridSpan` 2,4,8/`vMerge 143`/`tcW 1674`/`borders`/`shading BFBFBF`/`section 5`/`page size 11906x16838`/`orientation portrait`/`no 0000175`/`Jawal`/`Compiring`/`O/N 7/7`/`source hash e3d541…`/`generated hash 1bbd75…`/`source != generated`/`ReportFile saved`.

**J.12 Template Fidelity Tests:**

`test/docx-fidelity.spec.ts` — **18/18 PASS** (generated exists, ZIP valid, `document.xml`, table/section counts, T5 `16/16`/`gridSpan`/`vMerge`/`tblGrid`/`tcW`, `0000175` absent, `Jawal`/`Compiring` preserved, `O/N ≥7`, no fake evidence, template hash `e3d541…`, generated ≠ source). Full suite `npx jest` → **38/38 PASS** (10 raw-only + 10 assembly + 18 fidelity).

---

## 6. Visual Validation

LibreOffice/Gotenberg **not available** on Windows (`libreoffice`/`soffice` not found — see `DOCX_VISUAL_VALIDATION_J.md`).

**Result: `STRUCTURAL_PASS_VISUAL_PENDING`**

Structural proxy checks (all PASS per J.11) cover fidelity before PDF: `page count` (5 `sectPr`), `orientation` (`pgSz` + `orient`), each Section 2.1–2.7 via grid/widths/borders/shading, merged headers (`gridSpan`/`vMerge`), `BFBFBF`, header/footer, font/alignment. True visual PDF comparison requires Linux/Gotenberg `libreoffice --headless --convert-to pdf generated/...docx` then per-page compare of `Section 2.1–2.7` priority `T5 → widths → merged headers → borders → shading → breaks → header/footer → font` — see `DOCX_VISUAL_VALIDATION_J.md` for command and pending status. **Not claimed as PASS.**

---

## 7. Output Files Plan J

| Path | Type | Purpose |
|---|---|---|
| `bahan/11-referensi/DOCX_TEMPLATE_INVENTORY_J.md` | doc | J.1 — SHA256 `e3d541…`, 8 tables, 5 sections, T5 signature baseline |
| `bahan/11-referensi/DOCX_INJECTION_MAP_J.md` | doc | J.2 — safe placeholder strategy, T2–T7 XML targets |
| `bahan/11-referensi/DOCX_STRUCTURAL_VALIDATION_J.md` | doc | J.11 — 24 structural checks PASS |
| `bahan/11-referensi/DOCX_VISUAL_VALIDATION_J.md` | doc | Visual — proxy PASS, PDF `PENDING` |
| `bahan/11-referensi/IMPLEMENTATION_STATUS_J.md` | doc | This file |
| `scripts/validate_generated_docx.js` | script | J.11 validator (ZIP/parts/T5 16 cols/gridSpan/vMerge/tblGrid etc.) |
| `test/docx-fidelity.spec.ts` | test | J.12 — 18 fidelity checks |
| `generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx` | docx | Generated artifact (PizZip, XML-preserving) |
| `src/report-generator/*` (8 services + 2 validators + module/controller) | code | Generator (no HTML/CSS rebuild, no merged-cell flatten, no gridSpan/vMerge mutation) |
| `scripts/generate_plan_j.js` + `scripts/j_inventory.js` + `scripts/dump_tables.js` etc. | script | J tooling (not part of report) |

Source `prisma/schema.prisma` + `prisma/migrations/20261002093120_init_r_mars_raw_only_plan_g` unchanged in Plan J (no new migration). `package.json` deps `pizzip` + `docxtemplater` + `@xmldom/xmldom` (new).

---

## 8. Known Ambiguities (not silently fixed)

- **B04 `-`**: T4/IMEI `"-"` stays `raw STRING` verbatim; `parsed_*` null — no `"-"→0`.
- **B05 `> <`**: `Compiring` `> <` and `GSM 80%` stay raw `> < -`; `ComparisonOperator`/`GsmQuotaFlag` enums **BLOCKED**.
- **B06 `664/741`**: Alignment not proven — `raw STRING` verbatim `664`/`741` left as in template; `parsed INTEGER` BLOCKED.
- **B10 `0000175`**: Gap preserved — 13 LAMP, not 14.
- **B11 `SKU/SKUD`**: `Lokal Offtake SKU` verbatim `SKU` — never `SKU→SKUD`.
- **B12 `P-1`**: History vs workbook TBD — `wifi_prev`/`gsm_prev` stay `raw STRING` nullable.
- **B13 `SharePoint`**: `REFERENCE ONLY` (B13a); quota `GSM 80% dari  GB` missing → `gsm_quota_gb` `DECIMAL` TBD (`1024 vs 1000`).
- T5 `PREVENTIVE_INSPECTION` storage `OK/NOK` → `O/N` display via `w14:checkbox`; NOK does **not** auto-create corrective.

---

## 9. Git Safety

- Original template `bahan/01-template-report/MONTHLY REPORT…September.docx` **not modified** (hash `e3d541…` unchanged; generated is separate `generated/...`).
- Migration `20261002093120_init_r_mars_raw_only_plan_g` **not deleted**.
- No new Prisma migration in Plan J (safe subset already applied in Plan G).
- No typed promotion (`ComparisonOperator` etc.), no `@@unique` on `alias`/`subscribe`/`serial`, no `device 0000175`, no `Jadwal`/`Comparing`/`SKUD` autocorrect.
- No `report_devices` typed domain change — snapshot remains `FK+copy` (AGENTS §7).

---

## 10. Traceability

`FORENSIC_REPORT §6` grids/`BFBFBF`/`gridSpan [1,1,4,8,2]`, `FIELD_MAPPING 2.1-2.4`, `CHECKBOX_SPEC` (`w:checkBox 0` → `w14:checkbox` per data row R03–R15), `CONFLICT_LOG` 75 vs 76, `CALCULATION_RULES` TBD, `AGENTS §5/§6/§7/§11/§15/§17/§24`, `DOCX_TEMPLATE_INVENTORY_J` baseline, `DOCX_INJECTION_MAP_J`, `VALIDATION` (Plan I assembly 20 checks), `PIC_SIGNOFF_QUESTIONNAIRE` 7 CONFIRM (F2.1 14 detail OK), `PRISMA_GO_GATE` CONDITIONAL GO, `FINAL_DOMAIN_CONTRACT` (2.1–2.7 READY/BLOCKED).

## Verdict

**PASS_WITH_VISUAL_PENDING**

- **Structural fidelity:** **PASS** — 24 structural + 18 fidelity + 20 assembly = all PASS; T5 is primary fidelity test and it passes (`16 physical/logical`, `tblGrid`/`gridSpan`/`vMerge`/`tcW` unchanged, 13 data rows).
- **Visual (PDF render):** **PENDING** — not performed due to absent LibreOffice/Gotenberg on Windows; `JANGAN menyatakan visual PASS jika PDF/render belum diperiksa` (plan). Correct next step: run on Linux/Gotenberg and complete `DOCX_VISUAL_VALIDATION_J.md`.
- **Blocked semantics:** Correctly kept raw/TBD (not silently promoted).

**STOP after Plan J** — do not proceed to Plan K automatically.
