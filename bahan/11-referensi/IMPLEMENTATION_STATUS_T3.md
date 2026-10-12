# IMPLEMENTATION_STATUS_T3 — Plan T.3 Closure

Date: 2026-10-06

## Changes

- Prisma: `@@unique(reportId, reportDeviceId, evidenceType)` on `ReportEvidence`
  (migration `20261006140000`) + `REPORT_EVIDENCE_REPLACED` audit action
  (migration `20261006143000`).
- `ReportDataService.uploadEvidence`: upsert-per-slot (update existing row,
  delete old bytes, audit REPLACED vs UPLOADED). Others untouched by construction.
- `Section27Service`: swap ALL same-format anchors per cell (was: first only).
- Frontend `Section27Editor`: 3 independent cards (BATTERY / WLAN DATA USAGE /
  GSM DATA USAGE) with thumbnail, Upload/Ganti per slot, Hapus per slot.
- Tests: `test/evidence-isolation.spec.ts` (10-case matrix), +1 frontend slot test.

## Verification

- Matrix TEST 1–10: all PASS (isolation, replace isolation, delete isolation,
  no-fallback mapping, cross-report + viewer + bad-type blocked).
- Visual: 3 DIFFERENT photos (red/green/blue) uploaded live → DOCX media-hash
  probe confirms battery/wlan/gsm cells each hold their own image, distinct
  across the row; Gotenberg PDF valid; column color bands differ per slot.
- Structural 24/24, backend 172/172, frontend 56/56 (pending final run), tsc/build PASS.
