# DEPLOYMENT_RUNBOOK_S — Deployment Checklist (PLAN S §25)

Date: 2026-10-06 | Release: R-MARS v1.0.0-rc.1

1. Backup database (`pg_dump -Fc`, verify file) — BACKUP_RESTORE_S.md.
2. Deploy application artifact (backend `dist/`, frontend `.next/standalone` or `next start`).
3. Configure environment per ENVIRONMENT_MATRIX_S.md (inject secrets, never commit).
4. Run migrations: `prisma migrate deploy`; confirm "up to date".
5. Start backend (`node dist/main.js`, PORT set); start frontend (`next start`).
6. Verify health: `GET /health` → 200; readiness: `GET /ready` → 200.
7. Login as ADMIN (expect 201 + cookie); wrong password must 401.
8. Smoke test import: preview CSV fixture → 75 rows, schema valid.
9. Smoke test report: validate September report → READY; generate → 200/201.
10. Verify DOCX: `node scripts/validate_generated_docx.js` → 24/24.
11. Verify audit: `GET /audit-logs?take=5` shows recent actor actions.
12. Monitor: 5xx rate, failed logins, disk, DB connections for 24h.
