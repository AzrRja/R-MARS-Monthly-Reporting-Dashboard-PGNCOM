# PLAN_P_AUDIT — R-MARS Pre-Implementation Audit (PLAN P §3)

Date: 2026-10-05 | Baseline: Plans A–O PASS (backend 97/97, frontend 36/36, DOCX 24/24, visual 7/7)

## 1. Relevant Models (prisma/schema.prisma)

| Model | Key fields | P-relevance |
|---|---|---|
| `User` | id, username (unique), email (unique), passwordHash (bcrypt-12), role (ADMIN/PIC/VIEWER) | actor identity source |
| `Device` | id, aliasRaw, aliasNormalized, location, radioType, serialNumber, subscribeNumber, gsmNumber, imei1/2 | master mutated only by import + ACCEPT_SOURCE |
| `ReportDevice` | reportId+deviceId snapshot copies (aliasRaw, serialNumberRaw, subscribeNumberRaw, gsm/location/radioType raw, groupingChannelRaw) | IMMUTABLE history — never written by import/resolution |
| `Report` | id, region/area, periodStart/End, status, templateVersion, reportVersion | validate/generate/archive actions |
| `ImportLog` | id, reportId?, sourceName/Type, fileName/Hash, status STRING, inserted/updated/skipped/failed | no actor columns — gap |
| `ConflictRecord` | id, importLogId, fieldName, sourceValue, existingValue, sourceName, normalizedMatch, resolution enum (UNRESOLVED/RESOLVED), decidedBy/decidedAt | resolution actor is free-text body field — gap |
| `AuditLog` | DOES NOT EXIST | Plan P creates it |
| `ReportFile` / `PermitAttachment` | generated file / permit metadata | no actor columns — gap |

Migrations on disk: `20261002093120_init_r_mars_raw_only_plan_g`, `20261005063639_add_users_auth_n1`. DB live (PG_UP localhost:5435).

## 2. Endpoints

- Auth: `POST /auth/login` (public), `POST /auth/logout`, `GET /auth/me`, `POST/GET /auth/users` (ADMIN).
- Health: `GET /health` (public).
- Reports: `POST /reports` (ADMIN), `GET /reports[/:id]` (all), `PATCH/:DELETE` (ADMIN), `POST /reports/:id/snapshot` (ADMIN/PIC), `POST /reports/:id/validate|generate` (ADMIN/PIC, throttled), `GET /reports/:id/files[/:fileId]` (all).
- Imports: `POST /imports` (ADMIN), `POST /imports/devices/preview` + `POST /imports/devices[?importId]` (ADMIN, new Plan O), `GET /imports[/:id|/:id/conflicts]` (ADMIN/PIC), `POST /imports/:id/conflicts` (ADMIN), legacy `POST /imports/conflicts/:cid/resolve` (ADMIN/PIC, body `decidedBy`).
- Devices: CRUD, reads all roles, writes ADMIN.
- Audit endpoints: NONE. Preview store: in-memory `PREVIEW_CACHE` Map in `device-import.service.ts` (30-min TTL, single-instance).

## 3. Auth Context & RBAC

- `JwtStrategy.validate` returns `{ userId, username, email, role }` from DB lookup; available as `req.user` via `JwtAuthGuard` on every protected route. Only login/health are `@Public()`.
- `RolesGuard` enforces `@Roles()` from server identity; frontend role never trusted.
- Matrix (PLAN N, preserved): import/preview ADMIN-only; conflict view ADMIN/PIC; legacy resolve ADMIN/PIC; reads per-resource as documented in RBAC_MATRIX_N.md.

## 4. Conflict Schema & Import/Snapshot Flows

- Import: `validateCsvUpload` → `parseDeviceCsv` → `validateDeviceSchema` → `buildDeviceCsvPreview` + `detectMasterConflicts` (A/B/C classes) → preview cached → `importDevices` checks SHA256 idempotency → `$transaction` (insert valid, Conflicts for invalid+master, ImportLog SUCCESS/SUCCESS_WITH_CONFLICTS). Test 18 proves ReportDevice untouched.
- Conflicts: `fieldName` prefixed `FILE_SOURCE_CONFLICT:` / `MASTER_DATA_CONFLICT:<CODE>`; resolution enum UNRESOLVED default. Legacy resolve sets RESOLVED + decidedBy from body — no OPEN-state check, no transaction, no before/after, no audit.
- Snapshot: `ReportsService.snapshotReport` rebuilds ReportDevice from Device master; import never calls it.

## 5. Gaps Plan P Closes

1. `AUDIT_ACTOR_METADATA_REQUIRED` — no actor persisted anywhere.
2. No `AuditLog` model/endpoints.
3. `decidedBy` is client-supplied (actor spoofing); no `resolvedBy/resolvedAt/resolution` discipline, double-resolution possible, IDOR unchecked on legacy route (conflict not scoped to import).
4. No explicit ACCEPT_SOURCE path — `updated` stays 0 by design; needs transactional master update with before/after audit.
5. No `PreviewStore` abstraction (raw Map, untestable boundary, single-instance undocumented in code).
6. Import/report mutations emit no WHO/WHAT/WHEN records.
