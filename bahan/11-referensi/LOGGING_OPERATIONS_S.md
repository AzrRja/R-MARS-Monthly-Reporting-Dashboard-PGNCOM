# LOGGING_OPERATIONS_S — Observability (PLAN S §22–§24)

Date: 2026-10-06

## Current State

- App logs: NestJS `Logger` (`error/warn/log` only) + `SafeHttpFilter` status-code
  lines. Operators can diagnose auth failures (401/403 codes), import/validation/
  generation failures (coded 400s), storage failures, and 500s (generic message,
  detail server-side only).
- Business audit: `AuditLog` (actor/action/entity/metadata/result) — the source for
  WHO/WHAT/WHEN, not app logs.
- Health: `GET /health` (liveness) + `GET /ready` (DB `SELECT 1`, 503 when down);
  both live-verified. Shutdown: `enableShutdownHooks()` + Prisma `$disconnect`;
  generation single-flight map prevents overlap corruption.

## Rules

Never logged: passwords, JWTs, secrets, full sensitive bodies (verified in
`AuditService.sanitizeMetadata` + `SafeHttpFilter` redaction).

## Operational Requirement

Centralized log collection (retain 30d, alert on 5xx rate + failed logins) is
NOT implemented in-repo — required from the deployment environment.
