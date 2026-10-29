---
name: rmars-architecture
description: Use when navigating or editing the R-MARS repository (NestJS API + Next.js web + PostgreSQL + DOCX/PDF report generation) and you need the module map, integration boundaries, business invariants, or file locations before touching code.
---

# R-MARS Architecture

## What this project is

R-MARS = Regional Maintenance & Automated Reporting System for PGNCom
Regional I (initial area: Lampung). It stores radio POC device master data,
per-period maintenance/inspection data, evidence photos, permit scans, and
generates an official Monthly Report DOCX (+ PDF) from a fixed Word template.

Two applications in one repository:

| Path | Stack | Runs on |
|---|---|---|
| `src/` | NestJS 11, Prisma 6, TypeScript | API, default `PORT` 3000 (`main.ts:45`); the web client expects 3100 |
| `web/` | Next.js 16 App Router, Tailwind, client components | 3001 by default |

`web/src/lib/api/client.ts` hardcodes `NEXT_PUBLIC_API_URL || http://localhost:3100`.
Do not "fix" either port without checking `WEB_ORIGIN`, `.env`, and
`docker-compose.prod.yml`.

## Module map (backend)

`src/app.module.ts` imports: `PrismaModule`, `AuthModule`, `AuditModule`,
`StorageModule`, `ReportsModule`, `DevicesModule`, `ImportsModule`,
`AttachmentsModule`, `ReportFilesModule`, `ReportAssemblyModule`,
`ReportGeneratorModule`, `ReportDataModule`, `AreasModule`. A global
`ThrottlerGuard` is registered there.

| Module | Responsibility | Entry points |
|---|---|---|
| `auth` | JWT cookie auth, `RolesGuard`, `@Roles`, `@Public` | `jwt.strategy.ts`, `roles.guard.ts` |
| `audit` | Audit log writes + action names + `actorFromRequest`/`requestMeta` | `audit-actions.ts`, `audit.service.ts` |
| `storage` | `FileStorage` interface, `LocalFileStorage`, atomic writes, reconciliation | `file-storage.ts` |
| `reports` | Report CRUD, validation, generation workflow, file downloads, PDF | `reports.service.ts`, `report-validation.service.ts`, `report-workflow.service.ts` |
| `report-assembly` | Builds `ReportDataContract` from DB for one report | `report-assembly.service.ts`, `report-assembly.config.ts` |
| `report-data` | Per-section upserts, evidence upload/delete, section aggregate read | `report-data.service.ts`, `section-validation.ts` |
| `report-generator` | DOCX pipeline: template, sections 2.1–2.7, validators, permit | see skill `docx-pdf-generation` |
| `imports` | Excel/CSV device import, preview/commit, conflict resolution | `device-xlsx.ts`, `device-csv.ts`, `import.engine.ts` |
| `devices`, `areas` | Master data CRUD | — |
| `report-files` | Generated file metadata | — |

Dependency direction: controller → service → `PrismaService` / injected
`LocalFileStorage` / `DocxTemplateService`. No circular module imports exist;
keep it that way.

## Integration boundaries

- **Template**: `DocxTemplateService.TEMPLATE_PATH` = `process.env.TEMPLATE_PATH`
  or the absolute path `C:/R-MARS/new template/MONTHLY REPORT Template.docx`.
  In containers it is `/app/assets/template.docx` (`Dockerfile.api:23`).
  This file is immutable (SHA-256
  `8A76677307D81901F1417DBA051F845BD3AB7D0923F13C7DB555D91F56437D8C`).
- **Storage**: `LocalFileStorage` (filesystem) with `FILE_STORAGE_ROOT`;
  production uses `/app/generated`. `generated/` in the repo is a dev storage
  root — never write test artifacts into it.
- **Gotenberg**: `GOTENBERG_URL` (default `http://localhost:3000`),
  `/forms/libreoffice/convert` and `/forms/pdfengines/merge`,
  client timeout 90 s (`src/reports/report-workflow.service.ts:31`).
- **Frontend → API**: always through `web/src/lib/api/*` and `apiFetch`.

## Business invariants (do not change incidentally)

1. Report period is custom, not a calendar month: `period_start`/`period_end`
   are real dates; human formatting happens only at render time.
2. Master data is snapshotted into `report_devices` when the report is created;
   historical reports must reproduce even if master data changes.
3. Generated reports are `RAW-ONLY`: no recomputation of report data inside the
   generator; values come from the assembly contract.
4. Evidence: three categories (BATTERY, WLAN, GSM), two slots each
   (`slotIndex` 0/1); empty slots stay blank.
5. Permit is upload-only (PDF/JPG/PNG); the template's built-in permit scan must
   be stripped unless a permit was uploaded.
6. Identifiers (SN, subscribe number, IMEI, GSM number) are strings, never
   floats.
7. Section 2.7 evidence table T7 keeps one data row per device (expanded from
   the template's built-in rows when the report has more devices).
8. `report_files` rows are created only after post-generation structural +
   fidelity validation passes.

## Conventions already in the codebase

- Spanish/English-free naming: code is English, UI copy is Indonesian
  ("Jadwal Rencana", "Periode", "Compiring Usage"). Keep both consistent.
- Errors: `BadRequestException({ code, message })` for domain failures; plain
  strings in older services. Do not introduce a new error envelope.
- Logging: Nest `Logger` with a context string (`new Logger('ReportWorkflow')`).
- Dates: ISO `YYYY-MM-DD` in DB; `DD/MM/YYYY` for display
  (`src/common/date.util.ts`); durations are total seconds with `HH:MM:SS`
  presentation (`src/common/time.util.ts`).

## Before editing any file

1. Read `AGENTS.md` (project rules) and `docs/REFACTORING_AUDIT.md` (known debt).
2. `git status --porcelain` — the tree is intentionally dirty; preserve all
   existing modified/untracked files.
3. Check the module's `.module.ts` to know the DI graph before adding providers.
4. Search for existing helpers in `src/common/` before writing new ones.
5. Verify behavior with the tests that cover that module before refactoring.

## Hard rules

- Never modify `new template/MONTHLY REPORT Template.docx`.
- Never touch `web/temp_fe_out.txt` (metadata-only checks allowed).
- Never change API routes, status codes, roles, or DTO contracts as a side
  effect of a refactor.
- Do not stage or commit unless explicitly asked.
