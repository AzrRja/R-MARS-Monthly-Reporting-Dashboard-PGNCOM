# DOCX_RENDERING_FIXES_T — Injection & Rendering Fixes (PLAN T)

Date: 2026-10-06 | Template untouched; only cell content/checkbox/media bytes change.

## Fixes

- **Date wrapping** (`09/09/202 6`, `09//092026`): assembly now emits canonical
  `DD/MM/YYYY` from validated `YYYY-MM-DD` input; injector writes the full
  string into the existing run (single `w:t`), so no split/double-slash.
  Live DOCX probe: `09/09/2026`, `10/09/2026`, `09/10/2026` intact.
- **Multiline paragraphs**: new `setCellTextMultiline` clones the cell's run
  properties per line joined by `w:br` — formatting preserved.
- **2.2 total**: single authoritative computed total into the Total row's last
  cell; legacy `02:45:54` field overwritten, never a second source of truth.
- **2.3 raw**: per-column injection in template order (No/Alias + 9 raw cols);
  template art preserved when no manual value.
- **2.4 O/N**: stored `O`/`N` mapped to checkbox mechanism; blank = both
  unchecked (no auto-O).
- **2.5**: only user rows injected (max template rows); empty = untouched.
- **2.6**: URL run-text replaced in the existing SharePoint paragraph;
  hyperlink display updated; blank = untouched.
- **2.7 images**: media-bytes swap behind existing floating anchors
  (`r:embed` → same part path, PNG↔PNG / JPEG↔JPEG only) — geometry XML,
  counts, and rels untouched. Missing evidence = cell as-is.

## Verification

- Structural validator: 24/24 PASS on generated file.
- Gotenberg PDF: valid `%PDF`, 33–34 pages, sections found on pp. 16–23.
- Text search: `02:45:36` present, `Jadwal Rencana` + `Total` present.
- Date fix (multi-run rewrite + 8pt compact): DOCX XML shows single-run
  `09/09/2026`; PDF text search finds `09/09/2026` contiguous; `09//092026`
  absent. Narrow date columns no longer wrap mid-year.
- Root cause found during verification: template date cells fragment text
  across 3 runs (`09//`|`09`|`2026`); the first rewrite only replaced run 1.
  Fix clears all runs and writes one run with cloned rPr.
