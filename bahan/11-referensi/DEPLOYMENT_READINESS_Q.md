# DEPLOYMENT_READINESS_Q — Minimal Production Deployment Spec (PLAN Q §4.4–§4.6, §4.10–§4.13)

Date: 2026-10-05. No Dockerfile/CI exists in-repo; this is the minimal spec
(deploy target provides the container/orchestration layer).

## Runtime Topology

- `api` (NestJS, `node dist/main.js` after `nest build`): needs `DATABASE_URL`,
  `JWT_SECRET`, `WEB_ORIGIN`, `PORT`. Requires `prisma migrate deploy` as a
  release step before traffic. Health: `GET /health` (liveness), `GET /ready`
  (DB `SELECT 1`, 503 when down).
- `web` (Next.js `next start`): needs `NEXT_PUBLIC_API_URL` only.
- `db` (managed PostgreSQL 15+): backups per DATABASE_OPERATIONS_Q.md.
- No Redis, no S3, no Gotenberg required for serving traffic.

## File / Object Storage (§4.4)

- `FileStorage` interface + `LocalFileStorage` bound (`StorageModule`):
  `save/read/exists/delete/resolvePath` with traversal rejection. Dev behavior
  (local `generated/`) preserved; `ReportFile.objectKey` stays a server-resolved
  key, never client input.
- PRODUCTION REQUIREMENT: local FS is ephemeral — production must bind an
  `S3CompatibleFileStorage` (same interface; env `STORAGE_*`, keys via secrets
  manager) before horizontal scaling or containerized FS. No fake S3 shipped.

## Other Limitations (documented, code-safe)

- Preview cache (`MemoryPreviewStore`, 30-min TTL) and throttler are in-memory:
  single-instance only; scale-out needs sticky routing or a shared store.
- Logs: `Logger` warn/error + SafeHttpFilter codes; no passwords/tokens/secrets
  logged; business audit lives in `AuditLog`, not app logs.
- Shutdown: `enableShutdownHooks()` + Prisma `$disconnect`; in-flight generation
  guarded by existing 409 single-flight map.
- Auth posture unchanged from Plan N/P: 8h JWT cookie, login throttled, no refresh
  tokens (deferred), CORS allowlist, helmet, SafeHttpFilter.
