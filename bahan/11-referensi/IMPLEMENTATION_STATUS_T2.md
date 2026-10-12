# IMPLEMENTATION_STATUS_T2 — Plan T.2 Closure

Date: 2026-10-06

## Changes

- `src/report-generator/template-registry.ts` (new) + `template.controller.ts`
  (`GET /templates/active`) wired into `ReportGeneratorModule`.
- `ReportsService.create`: server-side template hash + contract canonicalization.
- `CreateReportDto`: `templateVersion` optional/deprecated.
- `Area` model + migration `20261006064132_plan_t2_area_master` + seed of the 5
  established REGION I areas; `AreasModule` with `GET /areas` (all roles);
  `ReportsService.create` requires active code (`INVALID_AREA` 400), persists
  canonical code (snapshot strategy unchanged).
- Frontend: `reports/new/page.tsx` rewritten (area dropdown, date pickers,
  segmented contract, readonly template card); `lib/api/reports.ts` gains
  `template()` + `areas()` + optional `templateVersion` in `create()`.
- Tests: `test/report-creation.spec.ts` (13), `web/src/test/report-create.test.tsx` (4).

## Verification

- Live: `/templates/active` returns pinned identity; create with `"fake"` →
  stored real hash; bad period/contract → 400; test report cleaned up.
- Live: `GET /areas` → 5 codes; MEDAN create 201; `NOWHERE` → 400
  `INVALID_AREA` (test row cleaned up); existing LAMPUNG reports compatible.
- Regression: backend 162/162, frontend 55/55, tsc both PASS, build PASS,
  DOCX 24/24.
- Docs: `AREA_SOURCE_OF_TRUTH_T2.md` added; T2 form/identity docs updated.
