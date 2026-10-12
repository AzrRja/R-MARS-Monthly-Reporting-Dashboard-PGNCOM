# PLAN_Q_AUDIT — Repository Audit (PLAN Q §3, Q1 entry gate)

Date: 2026-10-05 | Baseline: Plans A–P PASS (backend 117/117, frontend 44/44, DOCX 24/24, visual 7/7)

## 1. Current Architecture

- Backend: NestJS 11 (`src/`), Prisma 6.19.3 → PostgreSQL (`localhost:5435/rmars_dev` dev).
  Modules: Auth (JWT cookie + RBAC ADMIN/PIC/VIEWER), Audit (append-only AuditLog),
  Reports + workflow (validate/generate, throttled), Devices, Imports (CSV pipeline:
  `device-csv.ts` parse/validate → `device-import.service.ts` preview/commit →
  `conflict-resolution.service.ts` explicit resolution), ReportAssembly, ReportGenerator
  (PizZip in-place DOCX injection, template constant), ReportFiles, Attachments, Health.
- Frontend: Next.js 16.3.8 (`web/`), routes dashboard/reports/devices/imports/conflicts/
  audit/files/settings + login; `middleware.ts` cookie gate; centralized `lib/api/*`
  clients; role-gated buttons.
- Storage: local filesystem — generated DOCX under `generated/`, `objectKey` = local
  path; template read from `bahan/01-template-report/...September.docx`; Multer
  `memoryStorage` for uploads; preview cache = in-memory `MemoryPreviewStore` (TTL 30 min).
- Rate limiting: `@nestjs/throttler` in-memory (global 100/min; login 10, generate 10,
  validate 20, resolve 30 per min). Single-instance.
- No git repo, no Dockerfile, no docker-compose, no CI config in `C:\R-MARS`.

## 2. Production Assumptions / Gaps

| Area | Current state | Production gap |
|---|---|---|
| Env/secrets | `.env` (dev DATABASE_URL only) + `.env.example` placeholders; JWT fail-fast in prod; frontend only `NEXT_PUBLIC_API_URL` | No production secret manager; deployment must inject real secrets (Q1 §4.1) |
| Database | 3 migrations, history intact, additive-only P migration, `migrate status` clean | `package.json` uses `prisma migrate dev` (dev command) — prod must use `migrate deploy`; no backup/restore runbook (Q1 §4.2–4.3) |
| File storage | Local `generated/` paths in `objectKey`; download = metadata only (no streaming endpoint serves bytes) | Ephemeral FS unsafe for prod; needs `FileStorage` abstraction + S3 requirement doc (Q1 §4.4) |
| Preview storage | `PreviewStore` interface exists, only `MemoryPreviewStore` bound | Multi-instance/restart survival undocumented as code contract (Q1 §4.5) |
| Rate limiting | In-memory, correct for single instance | Shared-store requirement for scale-out (Q1 §4.6) |
| Auth | JWT 8h HttpOnly/Secure-prod/Lax cookie + Bearer fallback; login throttled; no refresh tokens (deferred, documented) | Acceptable; verify flags + expiry in Q1 §4.7 |
| CORS/helmet/errors | Allowlist CORS + credentials, helmet, SafeHttpFilter redaction | Verify in Q1 §4.8–4.9 |
| Health | `GET /health` (public, liveness only) | No `/ready` DB check (Q1 §4.11) |
| Shutdown | `PrismaService.onModuleDestroy` disconnects, but `main.ts` never calls `enableShutdownHooks()` | Graceful shutdown incomplete (Q1 §4.12) |
| Deployment | No Docker/prod build spec; `nest build` exists but no start:prod | Minimal deployment spec needed (Q1 §4.13) |
| Logging | `Logger` warn/error only, SafeHttpFilter logs status codes; AuditLog is business trail | Request/actor correlation in app logs unverified (Q1 §4.10) |

## 3. Q1 Blockers (preliminary)

None appear code-blocking: no secret leaks, no auth bypass, no snapshot mutation
path, no arbitrary file access (scoped `reportId+fileId`, validated filenames).
Expected outcome: PASS_WITH_LIMITATIONS (infra/deployment items), pending §4 verification.

## 4. Q2 Prerequisites

- No XLSX library installed (`xlsx`/`exceljs` absent — verified `npm ls` empty).
- XLSX source present: `bahan/03-master-device/Database_Perangkat_Radio_POC_PGN.xlsx`
  (13.4 KB; sheets `Rekapitulasi Perangkat` + `Grouping & Channel Radio`; device data
  starts row 5 with header `No.,Lokasi,Alias,Tipe Radio POC,Serial Number (SN),
  Subscribe Number,GSM Number,IMEI 1,IMEI 2`, 75 data rows; leading zeros stored as
  text `0000101`; second sheet out of scope).
- Canonical contract exists (`DeviceRowRaw` in `device-csv.ts`); import pipeline
  (`buildDeviceCsvPreview` → idempotency → `$transaction` → conflicts) is reusable
  if XLSX rows are mapped into the same shape after parsing.
- `CreateImportLogDto.sourceType` allowlist already includes `CSV`/`XLSX` tokens but
  services hardcode `DEVICES_CSV` — Q2 must introduce `DEVICES_XLSX` cleanly.
