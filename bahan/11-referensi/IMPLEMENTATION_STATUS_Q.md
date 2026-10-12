# IMPLEMENTATION_STATUS_Q — R-MARS (PLAN Q Closure)

Date: 2026-10-05

PLAN Q VERDICT: PASS_WITH_LIMITATIONS (code PASS; limitations infra/deployment-only, explicitly documented)

## Q1 — Production Readiness: PASS_WITH_LIMITATIONS

- Env/secrets: placeholders only in repo, JWT fail-fast, frontend secret-free. PASS
- Database: additive migrations, clean status, safe FK/indexes, `migrate deploy` rule. PASS
- Backup/restore: documented operational requirement, no in-repo automation. LIMITATION
- FileStorage: interface + `LocalFileStorage` (traversal-safe); S3 required for prod scale. LIMITATION
- PreviewStore/rate limiter: in-memory single-instance, documented. LIMITATION
- Auth/CORS/helmet/errors/logging: verified, unchanged posture. PASS
- Health/readiness: `GET /health` + `GET /ready` (DB check, 503 on failure). PASS
- Shutdown: `enableShutdownHooks` + Prisma disconnect. PASS
- Deployment: minimal spec written; no image/CI in-repo. LIMITATION
- Gate file: `Q1_PRODUCTION_GATE_Q.md` — no BLOCKED condition; Q2 cleared.

## Q2 — XLSX Import: PASS

- Library: `exceljs` only. Parser `src/imports/device-xlsx.ts`: ZIP-magic check,
  required sheet `Rekapitulasi Perangkat`, header-row auto-detect, blank-row skip,
  string-only cells (leading zeros preserved).
- Canonical rows feed the SAME validators/conflict/import/audit pipeline as CSV.
  `DEVICES_XLSX` source type; CSV behavior untouched.
- Real fixture: 75 rows, schema valid, `0000101` string, no `0000175`.
- Frontend accepts `.csv,.xlsx`, shows format badge, same endpoints.
- Contract doc: `XLSX_IMPORT_Q.md`.

## Invariants

1. Snapshots immutable — proven (O#18, P#16, Q2 snapshot test). 2. No semantic
auto-correction. 3. Raw vs normalized preserved. 4. Actor from server context.
5. CSV behavior unchanged. 6. DOCX fidelity unchanged. 7. No XLSX leakage into
ReportDataContract.

## Regression

Backend tests: 128/128 (117 baseline + 11 XLSX) · Frontend tests: 46/46
(44 baseline + 2 XLSX UI) · Security: 20 N + 20 P included, all PASS ·
Backend tsc: PASS · Frontend tsc: PASS · Frontend build: PASS ·
DOCX structural: 24/24 · DOCX visual: 7/7 (unchanged, not regenerated)

Database migration: none in Q (Q1 audit only) · DOCX generator changed: No ·
Template changed: No

Known limitations: in-memory preview/rate-limiter, S3 + shared store + backups
are deployment-side requirements, no refresh tokens, `updated` counts accepted
resolutions only.

Remaining blockers: none for Plan Q scope.
