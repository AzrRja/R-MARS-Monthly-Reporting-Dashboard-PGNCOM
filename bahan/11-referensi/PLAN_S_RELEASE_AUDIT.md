# PLAN_S_RELEASE_AUDIT — Release Audit (PLAN S §3)

Date: 2026-10-06 | Baseline: P PASS, Q PASS_WITH_LIMITATIONS, R PASS (live UAT 50/50).

## 1. Version / State

- Backend `r-mars@0.1.0`, frontend `web@0.1.0`. No git repo → no tags/commits;
  release identity = `R-MARS v1.0.0-rc.1` (see RELEASE_VERSION_S.md).
- Stack: Next.js 16.3.8, NestJS 11, Prisma 6.19.3, ExcelJS, csv-parse, PizZip,
  docxtemplater, @xmldom, Gotenberg 8 (container UP), JWT cookie auth,
  RBAC ADMIN/PIC/VIEWER.
- Live UAT env (Plan R): API `localhost:3100` (dist build), Postgres
  `rmars-postgres:5435/rmars_dev`, Gotenberg `:3000` — all UP at audit time.

## 2. Architecture (unchanged since R)

- `src/`: auth (JWT strategy/guards/RBAC), audit (append-only AuditLog +
  PreviewStore/MemoryPreviewStore), storage (`FileStorage` + LocalFileStorage),
  reports (lifecycle + workflow validate/generate + audit hooks), devices,
  imports (CSV/XLSX canonical pipeline + idempotency + explicit resolution),
  report-assembly (2.1–2.7), report-generator (PizZip in-place injection),
  report-files, attachments, health (`/health` + `/ready`).
- `web/`: dashboard/reports/devices/imports/conflicts/audit/files/settings +
  login; middleware cookie gate; centralized api clients; role-gated UI.

## 3. Environment Assumptions

- Dev: `.env` DATABASE_URL only; `web/.env.local` NEXT_PUBLIC_API_URL only.
- Prod: secrets injected (never committed); JWT fail-fast; `prisma migrate deploy`.
- No Dockerfile/CI in-repo → deployment spec docs only (Plan Q).

## 4. Production Dependencies

- Required: PostgreSQL 15+, Node 22 runtime, DOCX template file (hash-pinned).
- Optional at runtime: Gotenberg (visual validation only, not generation path).

## 5. Known Limitations (carried, infra-only)

Backups, S3/object storage, shared preview store, distributed rate limiter,
image/CI hardening, centralized logging, no refresh tokens. None is an unsafe
application path; all documented as OPERATIONAL_REQUIREMENT.

## 6. Deployment Requirements

Backup → env → `migrate deploy` → start backend/frontend → health/ready →
login → smoke import/report/DOCX/audit → monitor. Rollback = forward-fix first;
migration rollback only if reversible. See DEPLOYMENT_RUNBOOK_S.md.

## 7. Unresolved Risks

None application-level. Residual risk is operational (infra not yet provisioned).

## 8. Scripts / Migrations / Tests / Artifacts / DB

- Scripts: `prisma:*`, `build`, `start`, `test` (jest); web `dev/build/start/test`
  (vitest); `scripts/validate_generated_docx.js` (24 checks).
- Migrations (3, clean): init raw-only → users/auth → Plan P audit log.
- Tests: backend 128/128, frontend 46/46; tsc both PASS; build PASS.
- Artifacts: `generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx`
  (template hash `e3d541…`, generated `1bbd75…` per validator).
- DB assumptions: 75 devices, 1 LAMPUNG September report (13-row snapshot),
  UAT users `uat_*` present in dev DB only.
