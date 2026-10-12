# ROLLBACK_RUNBOOK_S — Rollback Plan (PLAN S §26)

Date: 2026-10-06

## Application Rollback

Redeploy previous artifact (`dist/` + `.next/`), restart, re-run health/ready
+ smoke login. Stateless — safe.

## Database Migration Rollback

Prefer FORWARD-FIX. All shipped migrations are additive (new table, new enum
value, nullable columns) with no data backfill, so rollback = redeploy app only;
do NOT run `migrate reset`. If a future migration is irreversible, never roll it
back blindly — restore from pre-deploy backup instead (point 1 of runbook).

## File Artifacts / Config

Generated DOCX files are reproducible (DB + template); keep previous copies
until the new release is accepted. Config rollback = re-inject previous env set;
never commit secrets during the process.

## Incident Isolation

Unhealthy release: remove from traffic (stop process / detach), keep logs + DB
snapshot for diagnosis, restore last-known-good artifact, verify smoke suite.
