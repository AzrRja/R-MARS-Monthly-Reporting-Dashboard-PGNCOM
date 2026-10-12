# KNOWN ISSUES — R-MARS

Tracked defects and risks that are **not yet fixed**. Each entry records enough
evidence to reproduce and remediate the issue without re-investigation.

Status values: `OPEN` (confirmed, not fixed) · `DEFERRED` (fix scheduled, not
started) · `FIXED` (resolved and verified). An issue is never marked `FIXED`
until a targeted fix, regression test, and DOCX/PDF visual verification exist.

---

## KI-001 — Section 2.7 evidence images are not embedded and image tokens remain in generated reports

- **Status:** FIXED · **Fixed in:** Phase E (`section-27.service.ts`)
- **Priority:** High — functional defect affecting report evidence
- **Affected area:** `src/report-generator/section/section-27.service.ts`
- **Discovered:** during Phase B/C browser + DOCX/PDF verification
- **Regression status:** Pre-existing. `section-27.service.ts` was unchanged from
  the Phase B/C baseline commit (`c0e8a84`); the defect was **not** introduced by
  Phases B/C.

### Observed behavior

When evidence bytes exist, `Section27Service.inject` entered the media-swap
branch and searched each T7 data cell for existing `<a:blip>` image anchors.
The T7 data cells contain **text tokens** such as `{GAMBAR EVIDENCE BATTERY}`
rather than image anchors. Because no anchors were found, the bytes branch
neither embedded the uploaded image nor cleared the token (the `setCellText(cell, '')`
clearing call only ran in the `!bytes` branch).

Note: the in-code comment claimed T7 cells "contain no w:drawing anchors (text
tokens only)", yet the bytes-path did not fall through to text clearing — this
contradiction was the root cause.

### Reproduction evidence

1. Blackbox E2E (`scripts/blackbox_test.py`) created an area LAMPUNG report and
   uploaded evidence for the first device row (`REG 1` / `LAMP_OMM`).
2. In the generated DOCX, all three evidence tokens for that row remained
   (`{GAMBAR EVIDENCE BATTERY}`, `{GAMBAR WLAN DATA USAGE}`,
   `{GAMBAR GSM Data USAGE}`), each located in a `w:tc` with `blips=0`.
3. Rows without uploaded evidence rendered as blank cells (correct).

### Expected behavior

- Uploaded evidence is embedded in the correct Section 2.7 cell.
- The corresponding text token is removed after successful image insertion.
- Empty evidence slots remain blank without altering table geometry.
- Other rows, section layout, headers, footers, and the official template remain
  intact.

### Fix (Phase E)

When a T7 evidence cell holds no usable `<a:blip>` anchor, the service now:

1. Adds the image bytes as a new `word/media/imageN.{png,jpeg}` part (detected via
   `detectImageKind`; PNG/JPEG only, matching upload validation).
2. Registers a new image `<Relationship>` in `word/_rels/document.xml.rels` with a
   unique `rId` (`nextRelId`) and unique media name (`nextMediaName`).
3. Clears the placeholder token and appends a valid inline DrawingML `<w:drawing>`
   run into the cell's existing first paragraph (preserving `w:tcPr`, borders,
   widths, numbering).
4. Sizes the image to the slot width (Battery/WLAN/GSM = 2563/2235/2134 twips minus
   margins) at the source aspect ratio (`imageDimensions`), capped at 2.0 in height.

If an anchor **is** present (future template), the original media-swap path runs
unchanged as a fallback. When bytes are absent, the token is cleared, the cell is
left blank, and no media part or relationship is created.

### Verification (Phase E)

- New suite `test/section-27-evidence.spec.ts` (8 tests): image part + rel created,
  drawing embedded, token removed (bytes present); blank + no media (bytes absent);
  Battery/WLAN/GSM independent in one row; two devices mapped to correct device and
  slot by distinct bytes; unique rIds/media names across 12 embeds; aspect ratio +
  geometry/numbering preserved; anchor fallback swaps bytes.
- Extended `test/t71-row-expansion.spec.ts`: expanded T7 (13 devices × 3 slots = 39
  drawings) clears all `{GAMBAR` tokens, keeps numbering, unique SDT ids.
- Full backend suite 244/244; frontend 66/66; backend + frontend builds exit 0;
  typecheck exit 0.
- Blackbox E2E with real uploads (report `cmv4pwt2800007k98xrge3bmv`, LAMPUNG):
  generated DOCX has 3 new media parts + 3 image rels, row 1 shows 3 drawings/3
  blips/0 tokens, rows without evidence show 0 drawings/0 tokens, whole doc 0
  `{GAMBAR}` tokens, all rel ids unique.
- PDF (28 pages): Section 2.7 on page 22 shows 6 placed images incl. the 3 evidence
  images at one y-row (3 evidence slots); `{GAMBAR` text absent; PENUTUP on page 26,
  no overlap.
- Master template SHA-256 unchanged:
  `8A76677307D81901F1417DBA051F845BD3AB7D0923F13C7DB555D91F56437D8C`.

### Release impact

Fixed and verified. Section 2.7 evidence images now render in generated DOCX/PDF.
