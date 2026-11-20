# COVER_RENDERING_FIX_T1 — Cover Fix Record (PLAN T.1)

Date: 2026-10-06 | File: `src/report-generator/docx-template.service.ts`
(`updatePeriodeParagraph` only). Template file untouched (sha256 `e3d541…` stable).

## Change

Old: write label into last text node, blank all others (dead SDTs remain).
New: unwrap SDTs → single plain run with cloned rPr + original pPr.

## Verification

- Generated DOCX: Periode paragraph has 0 SDT, 1 run, 1 text node with the
  full label.
- Gotenberg PDF p.2: `Periode: 16 Mei 2027 s.d. 20 Juni 2027` as one clean
  line (previously fragmented empties).
- Cover p.1 identical to template rendering (pre-existing truncation, not ours).
- Structural validator: 24/24 PASS. Template hash unchanged.
