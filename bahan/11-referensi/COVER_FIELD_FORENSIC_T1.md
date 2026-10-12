# COVER_FIELD_FORENSIC_T1 — Cover Defect Forensic (PLAN T.1 §1–§2)

Date: 2026-10-06

## Reported Defect

Generated cover shows "REGI..." clipped with a scrollable-field area. User
perceived the REGION dropdown as the broken control.

## Finding: the REGION Dropdown Is Innocent

- Cover title paragraph (p22): plain runs "MONTHLY RE"+"P"+"ORT"+" " + ONE
  `w:sdt` dropdown (`alias="Pilih Regional/Transmisi"`, content "REGION I").
  Single-line, centered, 72pt. No overflow mechanism — LibreOffice renders it
  as a static dropdown showing the selected value. Untouched by the fix.
- Page-1 "MONTHLY REPORT / REGIO" truncation exists byte-identically in the
  ORIGINAL template PDF (`tpl.pdf`) and generated PDFs. Pre-existing template
  rendering (likely cover background shape layering), NOT a generator defect.

## Actual Defect: the Periode Paragraph (p25)

- Template builds "Periode: ..." from SIX `dropDownList` content controls
  (Tanggal/Bulan/Tahun ×2) interleaved with plain runs ("Periode:", " ", "s.d").
- Old `updatePeriodeParagraph` wrote the full label into the LAST text node and
  emptied all others — leaving 6 dead SDT controls in the paragraph.
- LibreOffice renders dead dropdown controls as scrollable form fields, and
  their empty boxes stack around the text: the perceived "scrollbar/overflow"
  cover artifact.

## Generated-File Proof (pre-fix)

Periode paragraph in generated DOCX: `sdt count = 6`, all 6 with `""` text,
last `w:t` = `"Periode: 21 Agustus 2026 s.d. 20 September 2026"`.

## Exact Minimal Fix

Unwrap each `w:sdt` (splice its `w:sdtContent` runs in place), then collapse
the paragraph to ONE plain centered run `Periode: <label>`. Same paragraph
element, same page position, same font (cloned rPr), same center alignment.
Zero geometry change; form controls eliminated from output (a report is not
an interactive form).

## Container Dimensions / Properties

- Paragraph: centered (`w:jc center`), bold, 28pt Aptos (from template rPr).
- No table/textbox/shape involved — plain paragraph flow. Nothing to resize.
