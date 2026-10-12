# UAT_DOCX_R — DOCX Structural + Visual (PLAN R §23–§25, Q–S)

Date: 2026-10-06

## Structural (Scenario Q): 24/24 PASS

`node scripts/validate_generated_docx.js` → `passed:true, checks:24, failed:0`.
Covers table count (8), sections (5), T5 16-col grid/gridSpan(2,4)/vMerge(143)/
tblGrid/tcW(1674)/borders/shading, page size/orientation/breaks, media 84,
headers/footers 7/7, `0000175` absent, Jawal + Compiring preserved, O/N 7/7,
source≠generated hashes.

## Visual (Scenario R): 7/7 PASS

Per `DOCX_VISUAL_VALIDATION_J.md` (Gotenberg 8, LibreOffice): sections 2.1–2.7
all PASS. Gotenberg container verified UP during UAT. Generated artifact not
regenerated unnecessarily (reuse path); template untouched.

## Download (Scenario S)

- `GET /reports/:id/files` lists `R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx`.
- In-scope download 200 for ADMIN and VIEWER; cross-report 400; no path traversal
  (objectKey server-resolved, validated at DTO + storage layers).
