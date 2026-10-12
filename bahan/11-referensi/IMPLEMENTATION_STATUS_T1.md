# IMPLEMENTATION_STATUS_T1 — Plan T.1 Closure

Date: 2026-10-06

## Root Cause

`updatePeriodeParagraph` wrote the period label into the last text node and
blanked the rest, leaving 6 dead dropdown content controls in the paragraph.
LibreOffice renders dead dropdowns as scrollable form fields — the perceived
cover "textbox/scrollbar" artifact. The REGION dropdown was never the defect
(single control, renders statically); page-1 cover truncation is pre-existing
template rendering, byte-identical in `tpl.pdf`.

## Fix

Unwrap SDTs (splice `w:sdtContent` runs in place), collapse to one plain
centered run with cloned rPr + original pPr. Same paragraph, same geometry, no
controls in output. Template file untouched (sha256 `e3d541…`).

## Verification

- DOCX forensic: Periode paragraph 6 SDT → 0 SDT, 1 run, label intact.
- Gotenberg PDF: clean `Periode: 16 Mei 2027 s.d. 20 Juni 2027` line; cover
  identical to template rendering.
- Cover tests: 4/4 (no SDT, single occurrence, region dropdown preserved,
  template hash).
- Structural 24/24, backend 149/149, frontend 51/51, tsc/build PASS.
