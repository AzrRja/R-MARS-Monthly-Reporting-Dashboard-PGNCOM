---
name: docx-pdf-generation
description: Use when working on R-MARS report output — DOCX template handling, OOXML manipulation, section services 2.1-2.7, T2-T7 tables, header wrapping, evidence slot 0/1, permit attachment, Gotenberg PDF conversion or PDF merging, or generated-file regression tests.
---

# DOCX / PDF Generation (R-MARS)

This is the highest-risk subsystem. Treat every change as a contract change with
the official template.

## Immutable assets

- Master template: `new template/MONTHLY REPORT Template.docx`
  SHA-256 `8A76677307D81901F1417DBA051F845BD3AB7D0923F13C7DB555D91F56437D8C`.
  Never edit it. Re-verify the hash after any generation change.
- Path resolution: `DocxTemplateService.TEMPLATE_PATH` =
  `process.env.TEMPLATE_PATH` or `C:/R-MARS/new template/MONTHLY REPORT Template.docx`;
  containers use `/app/assets/template.docx`.
- Template inventory (do not regress): 8 tables, 5 `sectPr` (page orientations
  P/L/P/L/P), 5 explicit page breaks, 3 `<w:drawing>`, 2 `<w:pict>`,
  23 media parts, `rId39` → `word/media/image21.png` (built-in permit scan).

## Pipeline (current)

```
ReportWorkflowService.generateReport
  → ReportAssemblyService.assemble()            # DB → ReportDataContract
  → ReportGeneratorService.generateReportDocx()
      DocxTemplateService.loadZip()             # PizZip + SHA-256
      parseDocXml()                             # @xmldom/xmldom
      DocxStructureValidator (pre)
      cover / area headings / periode
      Section21..27.inject(...)
      normalizeAllTableHeaders() + applyTableTypography()
      cleanPlaceholdersAndTrailingSpacers()
      PermitService.apply()
      serialize → writeFileAtomic → post-validate (structure + fidelity)
  → report_files row (only if both validators pass)
```

PDF: `ReportWorkflowService.downloadPdf` → Gotenberg
`/forms/libreoffice/convert`, then `/forms/pdfengines/merge` when the report has
PDF permits. Client timeout `GOTENBERG_TIMEOUT_MS = 90_000` (Gotenberg itself uses
`--api-timeout=60s`).

## Section → table map

| Section | Service | Table | Notes |
|---|---|---|---|
| 2.1 Preventive Schedules | `section-21.service.ts` | T2 (7×14) | per-device schedule rows, `Jadwal Rencana Periode Berikutnya` |
| 2.2 Call Activities | `section-22.service.ts` | T3 (4×15) | duration is total seconds; HH:MM:SS presentation |
| 2.3 Device Managements | `section-23.service.ts` | T4 (10×14) | header c9 = `GSM 80% dari Maximum Quota (GB)` |
| 2.4 Preventive Inspections | `section-24.service.ts` | T5 (16×16) | rotated row 1 (`btLr`), O/N checkboxes |
| 2.5 Corrective Maintenances | `section-25.service.ts` | T6 (7×11) | list may be empty |
| 2.6 Schedule Realization | `section-26.service.ts` | — | SharePoint link + ZIP relationship |
| 2.7 Evidences | `section-27.service.ts` | T7 (5×14) | header + 1 data row per device (`ensureDataRows(t7, 1, 0, devices)`), `w:drawing` insertion |

Tables are located by signature, not index:
`findTableBySignature(doc, gridCols, expectedRows)`.

## OOXML rules

- Single source of XML: `DocxTemplateService`. Section services must not
  re-implement ZIP/XML plumbing.
- Table geometry is authoritative from `w:tblGrid` (twips). Cell text width =
  `gridWidths` × section text width − cell margins (216 twips default) — use
  `cellAvailTwips` / `getSectionTextWidthTwips`, never hardcoded widths.
- Rotated cells (`w:textDirection="btLr"`, T5 row 1) size against
  `trHeight − margins`; do not subtract paragraph indents.
- Header wrapping: `reflowHeaderCell` inserts `<w:br/>` at word boundaries /
  parenthesis / camelCase seams and only shrinks font (10 → 8 pt, 0.5 step) when
  the longest word still overflows by more than 1.5 pt.
- Typography: `applyTableTypography` forces `w:ascii`/`w:hAnsi` = `Aptos` on
  table runs and paragraph marks. Leave `w:cs`/`w:eastAsia` and sizes alone.
- Never rebuild a section from scratch; mutate the template structure.
- Keep headers, footers, borders, merged cells (`gridSpan`, `vMerge`), and page
  orientation untouched unless the section requires it.

## Evidence (T7)

- Types: `BATTERY`, `WLAN`, `GSM`; two slots per type, `slotIndex` 0 and 1.
- Slot 0 and slot 1 stack vertically inside the same cell.
- Upload allows PNG/JPEG only, ≤ 5 MB; sniff magic bytes
  (`src/report-data/evidence.util.ts` `detectImageKind`), never trust MIME.
- Rows are created/expanded per device; when a category has no bytes the cell is
  cleared to blank (no template art, no tokens).
- `Section27Service` must remain idempotent: re-injecting must not duplicate
  media parts or relationship IDs.

## Permit

- Upload-only: PDF / JPG / PNG, ≤ 10 MB
  (`src/attachments/permit.util.ts`, `detectPermitKind`).
- The template ships a pre-filled permit drawing (`rId39` → `image21.png`).
  Generated output MUST NOT contain it unless the report has an uploaded permit.
- `PermitService.apply` runs *after* `cleanPlaceholdersAndTrailingSpacers`
  (the trailing spacer cleanup anchors on that drawing). It keeps the paragraph
  shell to preserve pagination.
- Image permit → replaces media bytes and rescales into the original frame.
- PDF permit → not embeddable in DOCX; appended to the PDF via Gotenberg merge.

## Regression requirements

- Structural assertions come from real generated output, not mocks:
  `test/docx-fidelity.spec.ts`, `test/integration-report-generation.spec.ts`,
  `test/raw-only.spec.ts`, `test/section-*.spec.ts`, `test/r017-*.spec.ts`.
- Invariants that must always hold: table count 8, section count 5, page breaks
  5, `O`/`N` counts ≥ 7, no leftover `{PLACEHOLDER}` tokens, no `rId39` /
  `image21.png` when no permit is uploaded.
- For any behavioral change, generate a representative DOCX into an isolated
  temp directory (never `C:\R-MARS\generated`), inspect `word/document.xml`,
  and convert to PDF via Gotenberg if pagination could change.
- No visual acceptance without actual visual inspection. Report structural
  evidence only when images cannot be viewed.

## Pitfalls seen in this repo

- Comments that claim cells contain image anchors while they hold text tokens
  (root cause of KI-001). Verify inside the XML, not in the comment.
- Assuming `mc:Choice` is the direct parent of a drawing — use an ancestor walk
  (`closest`) to reach `w:r` / `w:tc` / `w:tr`.
- Treating optional DI (`@Optional() storageRootOverride`) as production wiring.
- Reusing template media names/relationship IDs instead of allocating new ones.
