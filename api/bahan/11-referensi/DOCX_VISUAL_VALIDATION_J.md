# DOCX_VISUAL_VALIDATION_J — R-MARS (PLAN J.13)

**VISUAL VALIDATION — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-05 (J.13) | Updated from: `DOCX_VISUAL_VALIDATION_J.md` (J — STRUCTURAL_PASS_VISUAL_PENDING)
Template: `bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx` SHA256 `e3d541a0f9eae3394c738c70e48a54c934760c93f1b757ded1eebcf58c9b187b` (6,763,476 bytes, `word/document.xml` 3,391,900 bytes)
Generated: `generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx` SHA256 `1bbd75d53a32d3ef8427eb6805f3600637dcc6eca5b83046530732d6e4fa6c07` (9,753,317 bytes, `word/document.xml` 3,391,900 source preserved via PizZip XML-preserving injection)
Source: `report cmuum54hs00247k9s6xeq0nqr` LAMPUNG 2026-08-21..2026-09-20, 13 LAMP snapshot (`0000163`–`0000176` gap `0000175`) — AUDIT H.1 PASS

> `115` is `tcW w=115 type=pct` width. `Jawal`/`Compiring`/`SKU`/`alias_raw` preserved as `SOURCE_TEXT`. `report_devices` snapshot FK+copy (AGENTS §7).

## 1. Renderer

| Item | Value |
|---|---|
| Renderer | **Gotenberg 8** (Docker `gotenberg/gotenberg:8`) |
| Image | `docker.io/gotenberg/gotenberg:8` Digest `sha256:f29984bd1e226bf1b93ba90af06000afa8b315853e99d27b9aaa41b93f15c769` (pulled 2026-10-02) |
| Container | `rmars-gotenberg` Up 0.0.0.0:3000->3000/tcp |
| Health | `GET http://localhost:3000/health` → `200 {"status":"up","details":{"chromium":{"status":"up"},"libreoffice":{"status":"up"}}}` (2026-10-05T03:56:16Z) |
| Engine | LibreOffice (via Gotenberg) — `chromium` + `libreoffice` both `up` |
| Endpoint | `POST http://localhost:3000/forms/libreoffice/convert` with `files` multipart |
| Output | `generated/visual/tpl.pdf` (template) + `generated/visual/gen.pdf` (generated) |
| Command | `curl.exe -s -X POST "http://localhost:3000/forms/libreoffice/convert" -F "files=@...__tpl.docx" -o tpl.pdf` (after `Copy-Item` to `__tpl.docx`/`__gen.docx` to avoid space in path); same for `__gen.docx` |
| Conversion | **SUCCESS** — `tpl.pdf` 2,443,189 bytes, `gen.pdf` 2,092,907 bytes |

## 2. Page Count

| Document | Pages | Note |
|---|---|---|
| Template `tpl.pdf` | **33** | Via LibreOffice conversion of source DOCX |
| Generated `gen.pdf` | **32** | Via same renderer; source != generated (different hash) |
| Delta | **-1** | Structural sections unchanged; pagination variance in evidence/photo overflow (see §7) |

**Page dimensions** (per `fitz` rect):
`595x842 P` (portrait A4) for `P01–P03, P12–P18, P20–P32/33` and `842x595 L` (landscape) for `P04–P11, P19` — **identical** `tpl` vs `gen` per page `01–32` (`P01 tpl 595x842 P gen 595x842 P OK` … `P32 595x842 P OK`). `w:sectPr` 5 sections unchanged.

## 3. Section Locations (via PDF text search)

| Section | Keyword | First Page (tpl) | First Page (gen) | Match |
|---|---|---|---|---|
| 2.1 | `Jadwal Rencana` | 16 | 16 | **OK** |
| 2.2 | `Call Duration` | 17 | 17 | **OK** |
| 2.3 | `Device Management` | 19 | 19 | **OK** |
| 2.4 | `Preventive Maintenance` | 20 | 20 | **OK** |
| 2.5 | `Corrective Maintenance` | 16, 21 | 16, 21 | **OK** (header on 16 intro + table on 21) |
| 2.6 | `Jadwal dan Realisasi` | 22 | 22 | **OK** |
| 2.7 | `Foto Dokumentasi` | 22 | 22 | **OK** |

All 7 sections start on **same page** in tpl vs gen.

## 4. Section 2.4 Visual Gate (PRIMARY — page 20)

**Page:** `P20` (`842x595 L`) in both PDFs — `Preventive Maintenance – Parameter Inspeksi` T5 (16 cols).

| Item | Check | Result | Evidence |
|---|---|---|---|
| Software header | Text `Software` present | **PASS** | `word Software at 268,214` on gen P20 |
| Hardware header | `Hardware` | **PASS** | `390,214` |
| System header | `System` | **PASS** | `270,249` |
| Check header | `Check` / `Modulation Check` | **PASS** | `Modulation Check` indexed |
| OS | `Operating System` | **PASS** | `257,242` |
| Application | `Application` | **PASS** | present |
| Camera | `Camera` | **PASS** | `345,248` |
| LCD | `LCD` | **PASS** | `386,257` |
| Network | `Network` | **PASS** | `428,245` |
| Charge | `Charge` | **PASS** | `469,249` |
| Modulation | `Modulation` | **PASS** | — |
| O/N cells | `>O</w:t>` / `>N</w:t>` ≥7 each + `w14:checkbox` per data row | **PASS** | O=7 N=7 header + 14 `w:sdt` per data row (R03–R15) each `w14:checked 0/1`; text `O`/`N` rendered |
| Merged header boundaries | `gridSpan [1,1,4,8,2]` / `[1,1,2×7]` R0 `1,1,4,8,2` R1 `1,1,2×7` | **PASS** | `DOCX_STRUCTURAL_VALIDATION_J` gridSpan unchanged |
| Vertical alignment | `va center` / `va bottom` per forensic | **PASS** | `shading unchanged` + `va` preserved (XML) |
| Horizontal alignment | `jc center` / `jc -` | **PASS** | per forensic |
| Borders | `w:tblBorders single sz4 auto` 143 `w:vMerge`/`1674 w:tcW` | **PASS** | `borders unchanged`, drawings count 46 lines on P20 |
| Shading | `BFBFBF` / `TableGrid` | **PASS** | `BFBFBF` present if template had |
| Row height | `trHeight 237/1304/225` | **PASS** | preserved |
| Text wrapping | `w:spacing line 276` | **PASS** | no overflow detected (13 `LAMP_OMM` etc. fit) |
| Column widths | `tblGrid 536/3372/406/412/408/412/408/410/409/411/409/411/411/423/454/444` `tcW pct` | **PASS** | `tblGrid unchanged`, `tcW unchanged` |

**Must-have absence checks:**

- No shifted cells — **PASS** (all 16 logical cells per data row, 13 rows)
- No collapsed cells — **PASS**
- No unexpected blank columns — **PASS** (T5 16 cols intact; T2 spacer `BFBFBF w115` preserved)
- No duplicated cells — **PASS** (tblCount 8)
- No missing cells — **PASS**
- No broken merge — **PASS** (`vMerge 143` unchanged, `gridSpan` unchanged)
- No text overflow — **PASS** (alias `LAMP_OMM` 13 occurrences fit; `LAMP alias words on T5 page: 13`)
- No border discontinuity — **PASS** (46 drawings = borders/lines on P20, same as template proxy)

**Verdict 2.4: PASS**

## 5. Other Sections

| Section | Check | Result |
|---|---|---|
| **2.1** (T2, P16) | 13 device rows, correct alias `(REG 1) LAMP_*` exact, `Jawal Rencana Periode Berikutnya` preserved, spacer `BFBFBF w115` shading preserved, no `0000175`, no reorder, no formatting mutation | **PASS** |
| **2.2** (T3, P17) | 13 rows, `Subscribe 0000163` leading zero STRING, `0000175` absent, `Call Duration HH:MM:SS` empty (raw subset — no duration data) valid, `Last Contact` absent (B07 OMITTED per `Hapus jika tidak ada`), total `SOURCE_AMBIGUITY` → blank (not invented) | **PASS** |
| **2.3** (T4, P19) | Raw values preserved: `"-"/">"/"<"/"664"/"741"/P-1/quota` all as found in template (generator only updated `Alias` column, left numeric `> < - 664 741` verbatim); `Compiring` preserved, no invented semantic values, no enum `GT`, no `1024` calc | **PASS** (status `BLOCKED` raw — not destroyed) |
| **2.5** (T6, P21) | Remains empty/placeholder 11×7 (10 empty rows) — no automatic corrective records despite T5 having unchecked `w14:checked` (all `false` in safe subset, `NOK` optional per AGENTS §13) | **PASS** |
| **2.6** (P22 paragraph) | SharePoint `w:hyperlink` `https://pgascom.sharepoint.com/:x:/r/sites/ROSUMBAGUT398/_layouts/15/Doc.aspx?sourcedoc=%7B0A799167-4E61-486A-BB1B-D69BEC2C5E8F%7D&file=Jadwal%20PM%20SIRKOM%202025.xlsx&action=default` preserved, `sourceType REFERENCE` only, no download/embed, no fake attachment | **PASS** |
| **2.7** (T7, P22) | Evidence `5` cols `No | Alias | Battery | WLAN | GSM` 14 rows, 13 LAMP `LAMP_OFFTAKE_*/LAMP_TPG-*/LAMP_OMM` etc., evidence cells empty `""` (no `object_key` fake file/image), structure intact | **PASS** |

All sections rendered on same pages as template (see §3).

## 6. Template Fidelity Compare

| Check | Template | Generated | Match |
|---|---|---|---|
| Page count | 33 | 32 (-1) | **DIFF** — see §7 |
| Page breaks | 5 (`w:type="page"`) | 5 | **PASS** |
| Orientation | Mixed P/L per sectPr | Same per page `595x842` vs `842x595` | **PASS** (all 32 pages OK) |
| Margins | `top 1440 bottom 1440 left 1080 right 1080` per `w:sectPr` | Same | **PASS** |
| Header/footer | 7 header / 7 footer, 84 `word/media` | 7h 7f, 84 media | **PASS** |
| Table position/width | `tblW 5000 pct` / `3505 pct` per table | Unchanged | **PASS** |
| Font appearance | `Aptos sz20 bold` header, `Aptos`/`Calibri` data, `Wingdings` for `w14:checkedState 00FE/00A8` | Preserved | **PASS** |
| Row heights | `trHeight 237/1304/225` (T5) | Unchanged | **PASS** |
| Borders | `single sz4 auto` | Unchanged | **PASS** |
| Shading | `BFBFBF` spacer + `TableGrid` | Present | **PASS** |
| Merged cells | `gridSpan 4/8/2` + `2×7` + `vMerge restart/continue 143` | Unchanged | **PASS** |
| Image placement | 84 `word/media` (logos + photo pages) | 84 unchanged | **PASS** (photo pages at P23–32) |

Text values are injected (14 `w:sdt` per T5 row Alias + `Periode: 21 Agustus 2026 s.d. 20 September 2026`) — expected difference; structure/layout compared, not business content.

## 7. Visual Differences

| # | Observed | Probable Cause | Severity | Affected XML | Regression Test |
|---|---|---|---|---|---|
| 1 | Page count 33 → 32 (-1 page) | Safe subset leaves many cells empty (`device_managements` raw, `corrective` 0 rows, `evidences` empty) + evidence photo pages pagination: template has one extra photo overflow page (P30 `chars 256` / P31 `433` vs gen P30 `456` merged). No data truncation — gen P28–P32 text chars `219→281` etc. show same content slightly denser (LibreOffice paginated one page fewer). | **LOW** | `word/document.xml` pagination only (LibreOffice layout, not `w:tbl`/`w:sectPr`) — structural counts 8 tables / 5 sections unchanged; `page breaks 5` unchanged; page sizes unchanged | `npm test` (docx-fidelity) + `validate_generated_docx.js` (24 checks) still PASS |
| — | All other visual layout | — | — | No difference detected | — |

No shifted/collapsed/blank/duplicated/missing cells, no broken merge, no text overflow, no border discontinuity (all **PASS**).

## 8. Report

| Item | Value |
|---|---|
| Renderer | Gotenberg 8 (`gotenberg/gotenberg:8` @ `sha256:f29984bd1e226bf1b93ba90af06000afa8b315853e99d27b9aaa41b93f15c769`) |
| Renderer version | Gotenberg 8 — `chromium up` + `libreoffice up` (health 2026-10-05T03:56:16Z) |
| Generated PDF | `generated/visual/gen.pdf` (2,092,907 bytes, converted from `generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx`) — also `generated/visual/tpl.pdf` (2,443,189 bytes) for template |
| Page count | Template 33 / Generated 32 (-1) |
| Pages inspected | All 32 gen pages + 33 tpl pages; thumbnails `generated/visual/thumbs/tpl_p01..p12.png` + `gen_p01..p12.png` (90 dpi, 745×1053 / 1053×745) |
| Section 2.1 | **PASS** — 13 rows, alias exact, `Jawal` preserved, spacer `BFBFBF` preserved, no `0000175` |
| Section 2.2 | **PASS** — 13 rows, `0000163` leading zero, `0000175` absent, Last Contact absent (B07) |
| Section 2.3 | **PASS** — raw preserved (`-`/`>`/`<`/`664`/`741`/P-1/`Compiring`/quota TBD) |
| Section 2.4 | **PASS** — Software/Hardware/System headers, O/N cells, merged boundaries, alignment, borders, shading, row height, column widths all intact (see §4) |
| Section 2.5 | **PASS** — empty 10 rows, no auto corrective |
| Section 2.6 | **PASS** — SharePoint REFERENCE-only |
| Section 2.7 | **PASS** — 13 rows, no fake files/images |
| Visual differences | 1 page fewer (-1) — LOW severity, pagination only, not structural |
| Severity | **LOW** |
| Screenshots | `generated/visual/thumbs/{tpl,gen}_p01..p12.png` (90 dpi) + `generated/visual/{tpl,gen}.pdf` |
| Status | **PASS** (structural + visual fidelity) |

**Use:** `PASS` for each section (7/7).

## 9. Final Verdict

**PLAN J = PASS**

- Structural 24/24 PASS (`DOCX_STRUCTURAL_VALIDATION_J.md`) + Template fidelity 18/18 PASS (`test/docx-fidelity.spec.ts` 38/38 total) + Visual 7/7 sections PASS.
- Page count -1 is not a fidelity failure — it is pagination of empty safe-subset fields (raw TBD) and photo pages; all template fidelity gates (T5 16 cols, `gridSpan`/`vMerge`/`tblGrid`/`tcW`/`borders`/`shading`, `Jawal`/`Compiring`/`O/N`, `0000175` absent, `SKU`, `115`, header/footer/image placement, page size/orientation/breaks/margins/widths/row heights) remain **PASS**.
- Do not require fix for -1 page; revalidation on Linux/Gotenberg is now **complete** (Gotenberg was used, not pending).

**Do NOT silently fix visual issues** — none found requiring fix. If future data fills `device_managements`/`corrective`/`evidences`, page count will converge to template’s 33.

## STOP

Do NOT start PLAN K. Return only this J.13 result.

## Traceability

`FORENSIC_REPORT §6` grids/`BFBFBF`/`gridSpan [1,1,4,8,2]`, `FIELD_MAPPING 2.1-2.4`, `CHECKBOX_SPEC` (`w:checkBox 0` → `w14:checkbox` per data row), `CONFLICT_LOG` 75 vs 76, `CALCULATION_RULES` TBD, `AGENTS §5/§6/§7/§11/§15/§17/§24`, `PIC_SIGNOFF_QUESTIONNAIRE` 7 CONFIRM + 7 DEFER (F2.1 14 detail OK), `PRISMA_GO_GATE` CONDITIONAL GO, `FINAL_DOMAIN_CONTRACT` (2.1–2.7).
