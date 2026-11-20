# RELEASE_ARTIFACTS_S — Release Artifact Inventory (PLAN S §29)

Date: 2026-10-06 | Release: R-MARS v1.0.0-rc.1

## Identity

- Version: `R-MARS v1.0.0-rc.1` (backend `r-mars@0.1.0` + frontend `web@0.1.0`
  release together; no git repo → no commit/tag; see RELEASE_VERSION_S.md).
- Migration version: `20261005075338_plan_p_audit_log_and_conflict_resolution`
  (3 migrations total, `migrate status` clean).
- DOCX template: `MONTHLY REPORT REGION I AREA LAMPUNG September.docx`
  (6,763,476 bytes, sha256 `e3d541a0f9ea…` per validator).
- Generated artifact: `generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx`
  (sha256 `1bbd75d53a32…` per validator).

## Build Outputs

- Backend: `dist/` via `nest build` (verified this release).
- Frontend: `.next/` via `next build --webpack` (verified, includes `/audit`).
- No secrets packaged: `.env*` gitignored, frontend bundle secret-free
  (ENVIRONMENT_SECURITY_S.md).

## Environment Requirements

Per ENVIRONMENT_MATRIX_S.md: PostgreSQL 15+, Node 22, `DATABASE_URL`,
`JWT_SECRET`, `WEB_ORIGIN`, `NEXT_PUBLIC_API_URL`; optional Gotenberg
(visual only). Release scripts: `scripts/smoke-release.js`,
`scripts/validate_generated_docx.js`.

## Test Evidence (this release)

Backend 128/128, frontend 46/46, tsc both PASS, build PASS, DOCX 24/24,
visual 7/7 (DOCX_VISUAL_VALIDATION_J.md, Gotenberg 8), live UAT 50/50 (Plan R),
release gate live 23/23 (Plan S §15–§21).

## Documentation Set

Plans P/Q/R/S reference docs in `bahan/11-referensi/` (91 files) + runbooks
(DEPLOYMENT/ROLLBACK) + USER_GUIDE_S.md. No deployment image/CI in-repo
(documented limitation).
