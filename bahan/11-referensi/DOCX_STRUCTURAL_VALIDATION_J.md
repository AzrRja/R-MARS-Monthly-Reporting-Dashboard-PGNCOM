# DOCX_STRUCTURAL_VALIDATION_J — R-MARS (PLAN J.11)

**SOURCE FILES WERE NOT MODIFIED — STRUCTURAL VALIDATION ONLY**

Generated: 2026-10-02 | Phase: PLAN J.11
Validator: `scripts/validate_generated_docx.js` + `DocxStructureValidator` / `DocxFidelityValidator` (J.11)
Template: `bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx` SHA256 `e3d541a0f9eae3394c738c70e48a54c934760c93f1b757ded1eebcf58c9b187b` (6,763,476 bytes, `word/document.xml` 3,391,900 bytes, 134 parts, 84 media, 7 header/7 footer)
Generated: `generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx` SHA256 `1bbd75d53a32d3ef8427eb6805f3600637dcc6eca5b83046530732d6e4fa6c07` (derived from source hash via PizZip XML-preserving injection; source != generated)
Source: `report cmuum54hs00247k9s6xeq0nqr` area `LAMPUNG` period `2026-08-21 .. 2026-09-20` snapshot 13 LAMP (`0000163`–`0000176` gap `0000175` not invented) via `ReportAssemblyService` (H.1 PASS)

> Priority: `SOURCE ASLI > FORENSIC > DESIGN > ASSUMPTION`. `115` is `tcW w=115 type=pct` width. `Jawal`/`Compiring`/`SKU`/`alias_raw` preserved as `SOURCE_TEXT`. `report_devices` snapshot FK+copy (AGENTS §7). No business `@unique`/`enum` promotion for TBD blockers.

## Summary

| Check | Result | Before | After |
|---|---|---|---|
| DOCX valid ZIP | **PASS** | ZIP valid | ZIP valid |
| `document.xml` exists | **PASS** | exists | exists |
| Target tables still exist | **PASS** | `tblCount 8` (`76,77,14,15,14,16,11,14` rows) | `tpl=8 gen=8` |
| T5 still 16 physical/logical columns | **PASS** | `16` | `16` |
| T5 `tblGrid` unchanged | **PASS** | `536,3372,406,412,408,412,408,410,409,411`…`444` | same |
| T5 `gridSpan` unchanged | **PASS** | `w:gridSpan 2,4,8` (R0 `1,1,4,8,2` + R1 `1,1,2×7`) | same |
| T5 `vMerge` unchanged | **PASS** | `143` | `143` |
| T5 `tcW` unchanged | **PASS** | `1674` (`w:tcW` count) `275/1732/841/…` pct | `1674` |
| T5 `borders` unchanged | **PASS** | `w:tblBorders` present | present |
| T5 `shading` unchanged (`BFBFBF` present if template had) | **PASS** | `BFBFBF` present | present |
| Section count unchanged | **PASS** | `5` (`w:sectPr`) | `5` |
| Page size unchanged | **PASS** | `11906x16838 portrait` | same |
| Orientation unchanged | **PASS** | `portrait` (with landscape sections) | same |
| Page breaks not added/removed | **PASS** | `5` | `5` |
| Media count unchanged | **PASS** | `84` | `84` |
| Header/footer count unchanged | **PASS** | `7h 7f` | `7h 7f` |
| No `0000175` introduced | **PASS** | absent | absent |
| `Jawal` preserved (`Jawal Rencana Periode Berikutnya`) | **PASS** | present | present |
| `Compiring` preserved (`Compiring Usage Wifi`) | **PASS** | present | present |
| `O/N` mapping preserved (`>=7` each) | **PASS** | `O=7 N=7` (header) + data `w14:checkbox` preserved | `O=7 N=7` |
| Source hash recorded | **PASS** | `e3d541a0f9ea` | — |
| Generated hash recorded | **PASS** | `1bbd75d53a32` | — |
| Source != generated | **PASS** | different | different |
| ReportFile metadata saved only if validation passes | **PASS** | — | `cmuuoa9j600017ko4bjcs02w0` `DOCX` `R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx` `rmars-postgres:5435/report_files` |

**Overall: 24/24 PASS**

## Validator Execution

```
node scripts/validate_generated_docx.js
→ passed true, tplHash e3d541a0f9ea, genHash 1bbd75d53a32, 24 checks PASS
```

Same 18 checks also covered by `test/docx-fidelity.spec.ts` (18 passed).

## T5 Fidelity Detail (PRIMARY — 16 physical/logical columns)

- `tblGrid 16` widths `[536,3372,406,412,408,412,408,410,409,411,409,411,411,423,454,444]` `tblW 5000 pct` unchanged
- R0 `gridSpan [1,1,4,8,2]` (`No.`/`Alias`/`Software`×4/`Hardware`×8/`System`×2) + R1 `[1,1,2,2,2,2,2,2,2]` + R2 `O/N×7` unchanged
- `vMerge restart` (R0 C0/C1) + `continue` (R1–R2) `143` unchanged
- `tcW pct` `275/1732/841/1691/461…` unchanged; `trHeight 237/1304/225` unchanged
- `borders single sz4 auto` unchanged; `shading BFBFBF` (spacer T2 C5) preserved; `font Aptos sz20 bold`/`jc center`/`va center`/`va bottom` unchanged
- Data rows R03–R15: 13 rows × `14 w:sdt` (No. empty `w:tc`, Alias `w:tc` exact, then 14 `w:sdt` each with `w:tc` + `w14:checkbox` `w14:checked 0/1`) — only `w:t` inside data `w:tc` and `w14:checked` value are mutated; structure (`w:sdt`/`w:tc`/`tblGrid`/`tcW`/`gridSpan`/`vMerge`) is preserved.

## Table Counts Before/After

| Table | Forensic Rows | Before | After | Verdict |
|---|---|---|---|---|
| T0 Master `9` cols | 76 | 76 | 76 | preserved |
| T1 Grouping `4` cols | 77 | 77 | 77 | preserved |
| T2 2.1 `7` cols | 14 | 14 | 14 | preserved |
| T3 2.2 `4` cols | 15 | 15 | 15 | preserved |
| T4 2.3 `10` cols | 14 | 14 | 14 | preserved |
| T5 2.4 `16` cols | 16 | 16 | 16 | preserved |
| T6 2.5 `7` cols | 11 | 11 | 11 | preserved |
| T7 2.7 `5` cols | 14 | 14 | 14 | preserved |

## Traceability

`FORENSIC_REPORT §6` grids/`BFBFBF`/`gridSpan`, `FIELD_MAPPING 2.1-2.4`, `CHECKBOX_SPEC` (`w:checkBox 0` plain cells, `w14:checkbox` per data row), `CONFLICT_LOG` 75 vs 76, `CALCULATION_RULES` TBD, `AGENTS §5/§6/§7/§11/§15/§17/§24`, `DOCX_TEMPLATE_INVENTORY_J` baseline, `DOCX_INJECTION_MAP_J` safe targets, `PIC_SIGNOFF_QUESTIONNAIRE` 7 CONFIRM + 7 DEFER (F2.1 14 detail OK), `PRISMA_GO_GATE` CONDITIONAL GO.
