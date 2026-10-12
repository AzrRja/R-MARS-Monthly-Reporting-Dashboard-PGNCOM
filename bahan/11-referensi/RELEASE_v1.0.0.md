# RELEASE_v1.0.0 — Final Release Record (FINAL §26)

Date: 2026-10-06

Version: v1.0.0 — NOT TAGGED (no production server available; see §31 rule).
RC: v1.0.0-rc.1 (this exact code + production-like verification).
Source commit: n/a — not a git repository (no SHA to record).
Docker images: `rmars-api:rc1` (~165MB), `rmars-web:rc1` (~76MB) — local only, not pushed.
Database migration: `20261005075338_plan_p_audit_log_and_conflict_resolution` (3 total, clean).
DOCX template hash: `e3d541a0f9ea…` (6,763,476 bytes, unchanged).
Backend tests: 128/128. Frontend tests: 46/46.
DOCX: 24/24. Visual: 7/7.
Production smoke: 8/8 on isolated production-like stack (DEPLOYMENT_REPORT_D.md).
Security: PASS, no HIGH/CRITICAL.
Backup: OPERATIONAL_REQUIREMENT (procedure in BACKUP_RESTORE_S.md, no target provisioned).
Known limitations: S3, shared preview/rate stores, automated backups, CI/CD,
refresh tokens — all documented, none an unsafe application path.

FINAL RELEASE STATUS: BLOCKED_INFRASTRUCTURE — promote to v1.0.0 (tag) only after
real production validation per FINAL §31. Production-like evidence stands accepted.
