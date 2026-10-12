# IMPLEMENTATION_STATUS_T — Plan T Closure

Date: 2026-10-06

## 1. Scope

Manual Section 2 entry (2.1–2.7) with report-scoped storage, assembly +
injection wiring, UI editors, tests, docs. No infra/prod changes.

## 2–8. Sections

- **2.1**: PASS — date pickers, DD/MM/YYYY, multiline, empty allowed, no defaults.
- **2.2**: PASS — HH:MM:SS entry, deterministic total (blank=0-in-total), single total.
- **2.3**: PASS — raw symbols/decimals/dates preserved, no semantic conversion.
- **2.4**: PASS — O/N exclusive, blank default, no auto-O, no auto-corrective.
- **2.5**: PASS — optional rows, report-scoped device select, no auto-generation.
- **2.6**: PASS — http(s) only, scheme allowlist, blank allowed, no hardcoded URL.
- **2.7**: PASS — PNG/JPEG + magic bytes, 5MB, scoped serve, aspect-safe swap.

## 9. Database changes

Migration `20261006041158_plan_t_report_operational_data`: 7 tables + 3 audit
actions + relations. Additive-only; existing tables untouched.

## 10. API changes

`ReportDataModule` (`/reports/:reportId/sections/...`): GET bundle; PATCH
2.1/2.2/2.3/2.4/2.6; POST+DELETE 2.5; POST+DELETE 2.7 evidence; scoped evidence
file serve. RBAC ADMIN/PIC writes, throttled, validated, audited.

## 11. UI changes

`section-data.ts` client + `SectionEditors.tsx` (7 editors, section-based
save/cancel via per-row Save, validation feedback) wired into report detail
page. VIEWER inputs disabled, no save buttons.

## 12. DOCX changes

No template change. Injectors now consume manual rows; total row authoritative;
media-bytes swap for evidence; `setCellTextMultiline` added. Live probe on
fresh report: dates/durations/raw values/total all correct in DOCX XML.

## 13. Structural validation

24/24 PASS (`validate_generated_docx.js`).

## 14. Visual validation

Gotenberg PDF valid (34 pages, sections on pp. 16–23). Prior 7/7 baseline
unchanged; manual-content visual spot-check via text search + thumbnails.
Date text-extraction caveat documented (XML correct).

## 15. Regression tests

Backend 145/145 (133 baseline + 12 Plan T); frontend 51/51 (47 + 4 section UI);
tsc both PASS; build PASS. Two intentional test updates (2.4 mapping text,
2.6 blank-default) + one spec-figure correction (01:41:54 → verified 02:45:36).

## 16. Known limitations

- Evidence swap requires same-format part available in template cell (PNG↔PNG,
  JPEG↔JPEG); exotic formats rejected rather than converted.
- T5/T6 row counts fixed at 13 by template (September scope).
- 2.4 findingNote stored per upsert call (last write wins per device).

## 17. Remaining blockers

None for Plan T scope.

## 18. Final decision

PLAN T = PASS.
