# KNOWN ISSUES — R-MARS

Tracked defects and risks that are **not yet fixed**. Each entry records enough
evidence to reproduce and remediate the issue without re-investigation.

Status values: `OPEN` (confirmed, not fixed) · `DEFERRED` (fix scheduled, not
started) · `FIXED` (resolved and verified). An issue is never marked `FIXED`
until a targeted fix, regression test, and DOCX/PDF visual verification exist.

---

## KI-001 — Section 2.7 evidence images are not embedded and image tokens remain in generated reports

- **Status:** OPEN · **Deferred to:** Phase E (document-generator maintainability)
- **Priority:** High — functional defect affecting report evidence
- **Affected area:** `src/report-generator/section/section-27.service.ts`
- **Discovered:** during Phase B/C browser + DOCX/PDF verification
- **Regression status:** Pre-existing. `section-27.service.ts` is unchanged from
  the Phase B/C baseline commit (`c0e8a84`); the defect was **not** introduced by
  Phases B/C.

### Observed behavior

When evidence bytes exist, `Section27Service.inject` enters the media-swap
branch and searches each T7 data cell for existing `<a:blip>` image anchors.
The T7 data cells contain **text tokens** such as `{GAMBAR EVIDENCE BATTERY}`
rather than image anchors. Because no anchors are found, the bytes branch
neither embeds the uploaded image nor clears the token (the `setCellText(cell, '')`
clearing call only runs in the `!bytes` branch).

Consequently:

- Uploaded evidence may not appear in the generated report.
- `{GAMBAR EVIDENCE BATTERY}` and related tokens may remain visible.
- Rows **without** uploaded evidence are reported to clear correctly (only the
  token-clearing path for empty slots executes).

Note: the in-code comment claims T7 cells "contain no w:drawing anchors (text
tokens only)", yet the bytes-path does not fall through to text clearing — this
contradiction is the root cause.

### Reproduction evidence

1. Blackbox E2E (`scripts/blackbox_test.py`) created an area LAMPUNG report and
   uploaded evidence for the first device row (`REG 1` / `LAMP_OMM`).
2. In the generated DOCX, all three evidence tokens for that row remained
   (`{GAMBAR EVIDENCE BATTERY}`, `{GAMBAR WLAN DATA USAGE}`,
   `{GAMBAR GSM Data USAGE}`), each located in a `w:tc` with `blips=0`.
3. Rows without uploaded evidence rendered as blank cells (correct).

Treat the above as reported evidence from the verification run until
independently reproduced with a fresh upload.

### Expected behavior

- Uploaded evidence is embedded in the correct Section 2.7 cell.
- The corresponding text token is removed after successful image insertion.
- Empty evidence slots remain blank without altering table geometry.
- Other rows, section layout, headers, footers, and the official template remain
  intact.

### Planned remediation

Defer implementation to **Phase E**. Investigate the existing T7 row/cell
structure and image-injection mechanism, implement the smallest targeted fix,
add regression tests for populated and empty evidence slots, regenerate
DOCX/PDF, and visually verify the output.

### Release impact

Reports that require Section 2.7 evidence images must not be considered fully
accepted until this defect is fixed and verified. Other report workflows may be
evaluated separately according to their requirements.
