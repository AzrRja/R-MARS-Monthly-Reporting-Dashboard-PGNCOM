# PRODUCTION_HARDENING_P — R-MARS (PLAN P §16)

Date: 2026-10-05

## PreviewStore Abstraction (§16)

`PreviewStore` interface (`src/audit/preview-store.ts`): `save/get/delete/exists`
over `{ buffer, sourceFileName, at }`. `MemoryPreviewStore` (DI-provided,
`AuditModule` export, injected into `DeviceImportService`) replaces the raw
`PREVIEW_CACHE` Map with identical semantics: key `fileHash[0:32]`, TTL 30 min,
server-side buffers only, `delete` after successful commit.

## Current Limitation (documented, not hidden)

- Single-instance in-memory. Multi-instance deployment loses preview affinity:
  `POST /imports/devices?importId=` must hit the instance that cached the preview,
  or callers must re-upload the file (supported path). Required for scale-out:
  shared store (Redis) behind the same `PreviewStore` interface — interface is
  ready, no fake persistent implementation shipped (per spec).
- Same constraint already applies to the in-memory rate limiter (PLAN N).

## No New Infrastructure

No Redis, no microservices, no S3 migration, no CI/CD overhaul in Plan P.
Migration `20261005075338` is additive-only (new table + enum value + nullable
columns); existing data intact; `prisma generate` clean.
