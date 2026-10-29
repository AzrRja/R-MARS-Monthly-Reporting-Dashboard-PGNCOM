# R-MARS Refactoring Audit (Phase 0)

Date: 2026-10-20
Repository: `C:\R-MARS`
Auditor scope: read-only inspection + existing validation commands. No source
files were modified for this audit.

---

## 1. Method

Inspected (actual source, not assumptions):

- Root config: `package.json`, `tsconfig.json`, `jest.config.js`, `nest-cli.json`,
  `prisma.config.ts`, `.gitignore`, `Dockerfile.api`, `docker-compose.prod.yml`
- `AGENTS.md`, `README.md`, `docs/*.md`
- Backend: all 92 files under `src/`
- Frontend: `web/package.json`, `web/next.config.*`, `web/src/app/**`,
  `web/src/components/**`, `web/src/lib/**`, `web/src/test/**`
- Prisma: `prisma/schema.prisma` (364 lines, 19 models, 4 enums) and the 10
  migration folders under `prisma/migrations/`
- Tests: 31 spec files under `test/`

Commands executed (safe, read-only): `git status`, `git log`, `npx jest`,
`npx tsc --noEmit`, `npx nest build`, `npx vitest run`, `npm run lint`
(web), `npm run build` (web), `psql` read-only counts, SHA-256 of the master
template.

---

## 2. Baseline (recorded before any refactoring)

### 2.1 Git

| Item | Value |
|---|---|
| Branch | `master` |
| HEAD | `b6e3bcf5afa13061efdc289bb525aca430ce3bed` |
| Last commit | `fix(security): validate trusted proxy and client IP` |
| Modified files | 52 |
| Untracked files | 23 |
| Staged files | 0 |

Working tree is intentionally dirty: R-01-1 … R-01-7 work is uncommitted. These
changes MUST be preserved; they are not refactoring debris.

Notable untracked items: `prisma/migrations/20261015154027_r01_evidence_slot_index/`,
`src/attachments/permit.util.ts`, `src/attachments/dto/upload-permit-attachment.dto.ts`,
`src/report-generator/permit.service.ts`, `src/storage/storage-reconciliation.*`,
`src/storage/storage-reconciliation.*`, `test/storage-*.spec.ts`,
`test/r017-*.spec.ts`, `web/src/components/report/PermitAttachment.tsx`,
`web/src/components/ui/*`, `web/src/test/permit-attachment.test.tsx`,
and the protected artifact `web/temp_fe_out.txt`.

### 2.2 Protected artifacts

| Artifact | Baseline | Verified |
|---|---|---|
| `new template/MONTHLY REPORT Template.docx` | SHA-256 `8A76677307D81901F1417DBA051F845BD3AB7D0923F13C7DB555D91F56437D8C` | unchanged |
| `web/temp_fe_out.txt` | 0 bytes, mtime `2026-10-12T13:28:59.2926155+07:00` | metadata only, untouched |
| `generated/` storage root | 1700 files / 733,449,935 bytes | unchanged |

### 2.3 Validation baseline

| Gate | Result |
|---|---|
| Backend tests (`npx jest`) | 31 suites / 381 tests passing, 0 failing |
| Backend typecheck (`npx tsc --noEmit -p tsconfig.json`) | 0 errors |
| Backend build (`npx nest build`) | success |
| Frontend tests (`npx vitest run`, `web/`) | 11 files / 95 tests passing |
| Frontend typecheck (`npx tsc --noEmit`, `web/`) | 0 errors |
| Frontend build (`npm run build`, `web/`) | success (Next.js 16, static + dynamic routes) |
| Frontend lint (`npm run lint`, `web/`) | **148 errors, 11 warnings, 21 files** — pre-existing |
| Master template hash | matches expected |

Lint breakdown (pre-existing, unchanged by this task):

- `@typescript-eslint/no-explicit-any` — 142
- `react-hooks/set-state-in-effect` — 5
- `react-hooks/immutability` — 1
- Warnings: `no-unused-vars` 7, `react-hooks/exhaustive-deps` 2,
  `@next/next/no-img-element` 2
- Worst files: `web/src/components/report/SectionEditors.tsx` (40),
  `web/src/test/critical-ui.test.tsx` (23),
  `web/src/app/reports/[id]/page.tsx` (16)

### 2.4 Database / test isolation baseline

`rmars_dev` row counts: `reports=53`, `report_files=37`, `report_evidences=92`,
`report_devices=987`, `permit_attachments=0`,
`corrective_maintenance_entries=31`.

Only one spec instantiates a real `PrismaService`
(`test/integration-report-generation.spec.ts`). All other specs use
hand-written Prisma fakes.

---

## 3. Architecture as built

### 3.1 Runtime shape

```
Next.js 16 (web/, port 3001)  ──HTTP/JSON, cookie JWT──▶  NestJS 11 API (port 3100)
                                                             │
                                                Prisma 6 ────┴──▶ PostgreSQL 16+
                                                             │
                                                LocalFileStorage (fs, atomic rename)
                                                             │
                                                DOCX (PizZip + @xmldom/xmldom)
                                                             │
                                                Gotenberg 8 (DOCX→PDF, PDF merge)
```

- `main.ts` sets `helmet`, `cookieParser`, CORS from `WEB_ORIGIN`, a global
  `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`), a global
  `SafeHttpFilter`, and `trust proxy` from `TRUST_PROXY`.
- `AppModule` registers `ThrottlerModule` plus a global `ThrottlerGuard`;
  feature modules: `Auth`, `Audit`, `Storage`, `Reports`, `Devices`, `Imports`,
  `Attachments`, `ReportFiles`, `ReportAssembly`, `ReportGenerator`,
  `ReportData`, `Areas`.
- Dependency direction is module → service → `PrismaService` / `LocalFileStorage`.
  No circular module imports were found.

### 3.2 Route surface

Controllers sharing the `reports` base path (6):

| Controller | Base | Notable routes |
|---|---|---|
| `reports.controller.ts` | `reports` | CRUD, `:id/snapshot` |
| `report-workflow.controller.ts` | `reports` | `:id/validate`, `:id/generate`, `:id/files*`, PDF download |
| `report-generator.controller.ts` | `reports` | `:id/generate-docx` |
| `report-assembly.controller.ts` | `reports` | assembly preview |
| `report-evidence.controller.ts` | `reports` | `:reportId/evidence/:evidenceId/file` |
| `report-data.controller.ts` | `reports/:reportId/sections` | section upserts |
| `template.controller.ts` | `templates` | template identity |

Route conflicts are currently avoided by distinct path segments, but the shared
prefix means route ownership is spread over five modules.

### 3.3 Authorization model

- Global `ThrottlerGuard`; per-controller `JwtAuthGuard` + `RolesGuard`.
- Roles: `ADMIN`, `PIC`, `VIEWER` (`UserRole`). Guards read the role from
  `req.user.role`; `RolesGuard` returns `true` when no `@Roles` metadata exists.
- Authorization is **role-based only**; there is no per-report ownership check.
  Evidence file download allows `VIEWER` by explicit `@Roles`.
- `actorFromRequest` throws a plain `Error` with `status: 401` (not an
  `HttpException`).

### 3.4 Report generation pipeline (actual)

`ReportWorkflowService.generateReport` →
`ReportGeneratorService.generateReportDocx`:

1. Load `report` + `reportDevice` snapshots (`subscribeNumberRaw` asc).
2. `ReportAssemblyService.assemble(reportId)` → `ReportDataContract`.
3. `DocxTemplateService.loadZip()` (template cached by hash) +
   `parseDocXml`.
4. `DocxStructureValidator` pre-validation.
5. Cover (`updateCoverParagraphs`), area headings, periode paragraph.
6. `Section21..Section27.inject(...)` — table-by-table OOXML edits.
7. Evidence buffers read from storage → `Section27Service` embeds into T7.
8. `normalizeAllTableHeaders` + `applyTableTypography` (R-01-7).
9. `cleanPlaceholdersAndTrailingSpacers`.
10. `PermitService.apply` — strip template permit or embed uploaded image.
11. Serialize XML, write DOCX atomically, hash, post-validate (structure +
    fidelity), then insert `report_files` row.

PDF path (`downloadPdf`): a per-request `Abstract`/Gotenberg POST to
`/forms/libreoffice/convert`, then `/forms/pdfengines/merge` to append PDF
permits. Both requests share `GOTENBERG_TIMEOUT_MS = 90_000`
(`src/reports/report-workflow.service.ts:31`).

### 3.5 Storage model

- `LocalFileStorage` with `FILE_STORAGE_ROOT` injection token and default
  `cwd/generated`; `writeFileAtomic` (temp file + fsync + rename) for atomic
  publication; `assertInside` blocks traversal.
- `report_evidences.objectKey` and `permit_attachments.objectKey` store relative
  keys. `report_files.objectKey` is written with the **absolute** `outPath`
  (`src/report-generator/report-generator.service.ts:181`), tolerated by
  `assertInside` but inconsistent with the other two.
- `StorageReconciliationService` reports `ORPHAN_FILE`, `MISSING_FILE`,
  `OUT_OF_ROOT`, `TEMP_FILE`; it does not delete anything.

---

## 4. Findings (evidence-based)

Severity: S1 = high risk / high value, S2 = medium, S3 = polish. "Phase" maps
to the requested workflow phases.

### F-01 — Blanket `@ts-nocheck` over the highest-risk subsystem (S1, Phase 4)

Evidence: 16 `src/report-generator/**/*.ts` files start with `// @ts-nocheck`
(`docx-template.service.ts:1`, `report-generator.service.ts:1`,
`permit.service.ts:1`, all `section/section-2*.service.ts`,
`validation/*.validator.ts`, `report-generator.module.ts`,
`report-generator.controller.ts`) plus 7 specs. `tsc` therefore reports 0
errors while these files receive no type checking at all.

Impact: OOXML manipulation is the core business risk; type errors there surface
only at runtime (tests cover current behavior, not future edits).

Constraint: removing `@ts-nocheck` wholesale is not behavior-preserving. Must be
done file-by-file with `tsc` evidence.

### F-02 — `ReportGeneratorService` mixes 6 concerns (S1, Phase 4)

`src/report-generator/report-generator.service.ts` (192 lines, `@ts-nocheck`)
combines: DB loading, assembly, template orchestration, section wiring,
evidence/permit storage reads (with `await import('../storage/file-storage')`),
filename construction, filesystem write, hashing, post-validation, and
`report_files` persistence. Return type declares `validation: any`.

Impact: hard to unit test; storage root and permit service are injectable only
through `@Optional()` constructor positions.

### F-03 — `DocxTemplateService` is a 971-line, 33-method god service (S1, Phase 4)

Evidence: `src/report-generator/docx-template.service.ts` — ZIP lifecycle,
XML parse/serialize, table discovery (`findTableBySignature`), row expansion
(`ensureDataRows`), cell text/SDT handling, header reflow/typography geometry,
cover/area/periode patching, placeholder cleanup.

Impact: single file owns every OOXML convention; changes to one concern risk
unrelated sections. Tests already pin geometry (381 passing), which makes an
incremental split feasible.

### F-04 — Gotenberg HTTP inline in the workflow service (S2, Phase 4)

Evidence: `src/reports/report-workflow.service.ts` — `fetch` to
`/forms/libreoffice/convert` (line ~217) and `/forms/pdfengines/merge`
(line ~293), timeout handling, error translation, all inside a 318-line service
that also does validation, generation, listing, and downloads.

Impact: no seam to test HTTP behavior without network; duplicate timeout policy.

### F-05 — Six controllers on `reports` (S3, Phase 2)

Evidence: see §3.2. Route ordering is implicit across modules.

Impact: discoverability and future collision risk, not current breakage.

### F-06 — Controller contains persistence + storage (S2, Phase 2)

Evidence: `src/report-data/report-evidence.controller.ts` injects
`PrismaService` and `LocalFileStorage` directly, performs the scope check and
file streaming, and writes 404 JSON by hand.

### F-07 — `ReportDataService` mixes 9 unrelated write endpoints (S2, Phase 2)

Evidence: `src/report-data/report-data.service.ts` (309 lines) handles schedule,
call duration, device management, inspection, corrective create/delete,
schedule-link, evidence upload (multer buffer + MIME sniff + storage write +
audit), evidence delete, and the read aggregate.

Impact: evidence upload is the only storage-touching concern; extracting it
would shrink the service and isolate filesystem semantics.

### F-08 — Optional DI used to make tests pass (S2, Phase 2/4)

Evidence: `ReportGeneratorService` constructor takes
`@Optional() storageRootOverride?: string` and `@Optional() permitSvc?: PermitService`
(`report-generator.service.ts:41-43`); `ReportWorkflowService` takes
`@Optional() audit?` and `@Optional() storage?`.

Impact: a wiring mistake (missing `PermitService`) silently disables permit
handling instead of failing at startup.

### F-09 — Config duplication for storage root (S2, Phase 5)

Evidence: default root computed in three places —
`file-storage.ts:14` (`GENERATED_DIR`), `report-generator.service.ts:154`
(`path.join(process.cwd(), 'generated')`), and test overrides passed as raw
`string` constructor arguments.

### F-10 — `any` used as the de-facto contract (S1, Phase 2/3/6)

Backend: `validation: any` in generator/workflow signatures,
`assembly.sections as any`, `secs['2.1_...']?.rows?.map((r: any) => ...)`,
`(this.prisma as any).reportEvidence`, `(this.prisma as any).permitAttachment`,
`Reflector` request casting in guards.
Frontend: 142 `no-explicit-any` violations (21 files).

Impact: contract drift between `ReportDataContract` and generator is invisible.

### F-11 — Period/date formatting duplicated (S3, Phase 2)

Evidence: `report-assembly.service.ts:8-11` defines `formatPeriodLabel`;
`report-generator.service.ts:64` and `:157-158` inline the same
`toLocaleDateString('id-ID', …)` formatting (long and short forms).
`common/date.util.ts` holds `isoToDisplay` and `isoToDisplayOrRaw` — two
near-identical functions kept intentionally ("legacy behavior"), which is a
documented divergence rather than a bug.

### F-12 — Image sniffing duplicated (S3, Phase 2/4)

Evidence: `src/report-data/evidence.util.ts` `detectImageKind` and
`src/attachments/permit.util.ts` `detectPermitKind` implement the same PNG/JPEG
magic-byte checks (permit adds `%PDF`). Both are imported by
`permit.service.ts`.

### F-13 — Integration test writes to the live dev database (S1, Phase 6)

Evidence: `test/integration-report-generation.spec.ts` creates a real
`PrismaService` and `reportsService.create(...)` against `DATABASE_URL`;
`afterAll` disconnects and removes the temp storage dir but does **not** delete
the report/devices/files rows it created. During R-01-7 verification this added
1 report, 13 `report_devices`, and 2 `report_files` rows (removed manually).

Impact: silent data drift in `rmars_dev` on every full-suite run, plus storage
rows pointing at temp paths.

Status (Phase 2C): resolved in `test/integration-report-generation.spec.ts` —
the report (`Cascade` to devices/files/evidences) and its report-scoped
`audit_logs` rows are deleted by id in a `finally`-equivalent block that runs on
pass and on failure; cleanup failures never mask the original test error; a
`DATABASE_URL` host/database allowlist aborts the run against a non-local or
unexpected database. Historical pollution from pre-2C runs (13 far-future
LAMPUNG reports, created 2026-10-09…2026-10-15, holding 10 `report_files` and 156
`report_devices` rows) is pre-existing dev data and was deliberately **not**
deleted.

### F-14 — Non-spec scripts inside `test/` (S3, Phase 6)

Evidence: `test/check-forbidden.ts`, `test/check-reports.ts`,
`test/create-fresh-report.js`, `test/test-empty-report.js`. Jest
`testMatch: ['**/*.spec.ts']` excludes them, so they are inert but look like
tests.

Status (Phase 2C): resolved — moved to `scripts/` with explicit headers
(`check-forbidden.ts` and `test-empty-report.js` are legacy/non-runnable;
`create-fresh-report.js` is destructive-by-design), `jest.config.js` now ignores
`<rootDir>/scripts/`, and `npm run manual:reports` exposes the one read-only
tool. `test/` contains only `*.spec.ts`.

### F-15 — Frontend duplication of load/error state (S2, Phase 3)

Evidence: `web/src/app/reports/[id]/page.tsx` (~12.6 KB) holds 10 `useState`
values, sequential `try/catch` loads, and repeated
`catch(e:any){setX(e.message)}`. Similar loading/error blocks are repeated in
`dashboard`, `imports`, `reports`, `conflicts`, `files`, `devices`.
`web/src/app/**` are all client components (`"use client"` in 11 pages).

`web/src/components/report/SectionEditors.tsx` (379 lines) is the single largest
component and the top lint offender (40 errors).

### F-16 — Role-only authorization, no resource scoping (informational)

All report reads/edits are authorized by role only. This matches the current
product decision (no ownership model exists in the schema). Not a defect to be
"fixed" by refactoring; any change would be a business change.

### F-17 — `report_files.objectKey` absolute vs relative keys (S2, Phase 5)

Evidence: `report-generator.service.ts:181` persists `objectKey: outPath`
(absolute). `report_evidences`/`permit_attachments` store relative keys.
`StorageReconciliationService` has an `OUT_OF_ROOT` category, so the mismatch is
known but unresolved.

### F-18 — Repository root clutter (S3, hygiene)

Root contains dozens of investigation artifacts (`audit*.txt`, `jest-*.txt`,
`verify_*.py`, `check_templates.py`, `temp_docx*`, `dist/`, `chrome-profile/`,
`uat-shots/`). Most are covered by `.gitignore` (verified) and are untracked;
none are referenced by package scripts.

### F-19 — Duplicate `report` decompression logic risk (informational)

`DocxTemplateService.loadZip()` caches the template by hash; the generator later
re-opens the generated buffer with `require('pizzip')` inline
(`report-generator.service.ts:168`). Works, but mixes module systems and
duplicates ZIP parsing concerns inside the orchestrator.

---

## 5. Existing vs introduced problems

All findings above are **pre-existing**; this audit introduced no source
changes. The dirty working tree is intentional R-01 work and is not part of any
finding.

No known test failures exist at baseline. Any failure encountered later must be
compared against §2.3 before being attributed to a refactoring step.

---

## 6. Recommended refactoring order

Each step is behavior-preserving and independently verifiable. Do not start a
step until the previous one is green.

1. **Phase 4a — Storage seam in the generator (F-02, F-08, F-09, F-19).**
   Inject `FileStorage` instead of constructing `LocalFileStorage` with
   `await import`; replace `@Optional() storageRootOverride: string` with an
   explicit provider. Keep `generateReportDocx` output identical (hash-compare a
   generated DOCX before/after).
2. **Phase 4b — Extract Gotenberg client (F-04).** Move convert + merge +
   timeout + error mapping into `GotenbergClient`; `ReportWorkflowService`
   delegates. Assert identical request paths, timeouts, and error codes.
3. **Phase 4c — Split `DocxTemplateService` by concern (F-03).** One concern per
   step: (i) template/zip access, (ii) table geometry helpers, (iii) header
   reflow/typography, (iv) document metadata (cover/area/periode). Pure helpers
   move first; decorators/DI last.
4. **Phase 4d — Type the generation contract (F-01, F-10).** Introduce explicit
   row types for the eight section feeds, then remove `@ts-nocheck` from the
   smallest files upward, running `tsc` + focused specs after each file.
5. **Phase 2 — Backend layering (F-06, F-07, F-11, F-12).** Move evidence file
   serving into `ReportDataService`; extract evidence upload/delete into an
   evidence-focused service; centralize date/period formatting and image
   sniffing.
6. **Phase 3 — Frontend (F-15).** Extract a shared data-loading hook and shared
   `PageState` boundary; split `SectionEditors.tsx` and
   `reports/[id]/page.tsx` along existing section boundaries; keep all
   client-component behavior and copy.
7. **Phase 5 — Storage/keys (F-17).** Normalize new `report_files.objectKey`
   values to relative keys only if reconciliation and downloads are updated in
   the same change; existing rows must keep working.
8. **Phase 6 — Quality (F-13, F-14, F-18, lint).** Add cleanup for
   integration-test rows (transactional rollback or explicit deletion), move
   helper scripts out of `test/`, and reduce `no-explicit-any` only in touched
   files.

Explicitly **not** planned: directory restructure, new state library, dependency
upgrades, auth/authorization changes, schema changes, template changes.

---

## 7. Guardrails for every subsequent phase

- Never edit `new template/MONTHLY REPORT Template.docx`; re-verify SHA-256.
- Never touch `web/temp_fe_out.txt` (metadata-only checks allowed).
- Never run destructive Git commands or stage/commit.
- Never run migrations, deletes, or cleanup against `rmars_dev`.
- Do not write into `C:\R-MARS\generated`; use temp roots for generation tests.
- After each change: focused spec → full backend suite → `tsc` → `nest build`
  → web `vitest` → web `tsc` → `next build`.
- Report DOCX/PDF changes require structural inspection of real output; visual
  acceptance may only be claimed after actual visual inspection (unavailable to
  an automated agent).
- Record new lint violations separately from the 148/11 baseline.

---

## 8. Limitations of this audit

- No visual inspection of generated DOCX/PDF is possible in this environment;
  structural assertions only.
- `graphify`/dependency-cruiser style tooling is not installed; module graph was
  derived by reading imports (no circular imports found).
- Role semantics (who is a PIC vs VIEWER in production) are not documented in
  the repository and were not inferred.
- The DB baseline reflects the local `rmars_dev` instance only.

---

## 9. Progress log

### Phase 0/1 - Audit + project skills (done)

- This document created from the post-R-01 codebase.
- Seven skills added under `.opencode/skills/` and indexed in `AGENTS.md` §25.

### Phase 2A - Report artifact persistence seam (done)

- New boundary: `src/report-generator/report-artifact-store.ts`
  (`ReportArtifactStore`) owns artifact naming, atomic write + hash,
  `report_files` metadata, evidence-slot reads, and permit reads.
- `ReportGeneratorService` now orchestrates only; it no longer imports `fs`,
  `path`, `crypto`, `writeFileAtomic`, and no longer computes the storage root.
  `PermitService` and `ReportArtifactStore` are required constructor deps
  (`@Optional()` removed for this seam).
- `ReportGeneratorModule` imports `StorageModule` and provides
  `ReportArtifactStore`; storage root now comes from `FILE_STORAGE_ROOT`
  through `LocalFileStorage` instead of `process.cwd() + 'generated'`
  (identical in production: `/app/generated`).
- Behaviour preserved: regenerating the MEDAN report reproduced the pre-change
  artifact exactly (same file name, same 7,824,009 bytes, identical
  `word/document.xml` SHA-256).
- Tests: `test/report-artifact-store.spec.ts` (12) +
  `test/report-generator-persistence.spec.ts` (4); suite now 33/397.
- Known limitation recorded: `@nestjs/passport` ships ESM and is not
  transformed by this Jest config, so the module file cannot be instantiated in
  a spec. Wiring is verified by a static registration check plus a real DI
  compile of the provider graph (controllers/guards excluded).
- Not changed: Gotenberg client (F-04), `DocxTemplateService` (F-03),
  object-key normalisation (F-17), `@ts-nocheck` (F-01), frontend.

### Phase 2B - Gotenberg transport client (done, closes F-04)

- New `src/reports/gotenberg.client.ts` (`GotenbergClient`): base-URL
  resolution (`GOTENBERG_URL`, trailing-slash normalisation), multipart
  construction, 90s abort, response buffering, and typed failures
  (`GotenbergConversionError` / `GotenbergMergeError` with
  `kind = upstream | timeout | connection`). No URL, header, body, or
  document content is carried in an error.
- `ReportWorkflowService` keeps orchestration and the public error mapping
  (`PDF_CONVERSION_FAILED`, `PERMIT_MERGE_FAILED`, 400) and the sanitized
  `ReportWorkflow` log lines; it no longer calls `fetch` or builds multipart
  bodies. The client is a required constructor dependency (no `@Optional()`),
  registered in `ReportsModule`.
- Transport no longer leaks into tests: workflow tests inject a fake client.
  New `test/gotenberg-client.spec.ts` (16) covers convert/merge payloads,
  non-2xx, connection failure, timeout, sanitization, DI, and workflow
  delegation; the pre-existing `report-download.spec.ts` still pins the
  end-to-end path.
- Live check against `gotenberg/gotenberg:8`: reference MEDAN DOCX →
  641,898-byte PDF, 35 pages (identical byte size and page count to the
  pre-refactor output); two-copy merge → 70 pages. Container stopped after.
- Suite now 34/413. Internal log detail for merge failures now prints the
  failure kind (`upstream`/`timeout`/`connection`) instead of the error class
  name; public codes unchanged.

### Phase 2C - Test hygiene + integration isolation (done, closes F-13/F-14)

- Moved the four non-spec tools out of `test/` into the existing `scripts/`
  directory (content preserved except the relative `src` paths that the move
  required): `check-reports.ts` (read-only, now `npm run manual:reports`),
  `check-forbidden.ts` and `test-empty-report.js` (documented as legacy /
  not runnable: pre-Phase-2A generator constructor, and a `require` of TS
  sources), `create-fresh-report.js` (documented as destructive: it deletes
  LAMPUNG reports in the Aug-Sep 2026 window).
- `jest.config.js` ignores `<rootDir>/scripts/`; discovery is still 34 spec
  files, `test/` now contains only `*.spec.ts`.
- `package.json` adds `test:integration` (single-file, `--runInBand`) and
  `manual:reports`; no dependency changes.
- `test/integration-report-generation.spec.ts` now:
  - aborts unless `DATABASE_URL` points at `localhost`/`127.0.0.1`/`::1`
    and a database in `rmars_dev|rmars_test|rmars_integration`
    (`RMARS_ALLOW_NONLOCAL_TEST_DB=1` is the explicit escape hatch);
  - tracks the created report id and deletes, in one cleanup helper, the report
    (Cascade covers devices/files/evidences) plus its report-scoped
    `audit_logs` rows, tolerating `P2025` only;
  - runs cleanup on pass and on failure, keeps the original test error as the
    reported failure, and surfaces cleanup failures separately via
    `console.error`;
  - asserts no report/audit residue remains;
  - has a `RMARS_INTEGRATION_FORCE_FAILURE=1` switch so the failure path can be
    verified deterministically without editing the spec.
- Verified: normal run exit 0 (DB unchanged); forced-failure run exit 1 with the
  intentional error propagated and DB still unchanged (no new report, no new
  audit rows); `npx jest --listTests` = 34, no `scripts/` entries.
- Baseline audits: DB inventory 53/37/987/92/0/31 before and after, plus
  `audit_logs` 4897 (4775 report-scoped) unchanged; 13 pre-existing far-future
  LAMPUNG reports left untouched (see F-13).
- Limitations: the two legacy scripts remain broken (documented, not repaired);
  one full-suite run logged a Jest "worker failed to exit gracefully" warning
  that did not reproduce on the immediate re-run (exit 0, 34/413 both times).

### Phase 2D-B - DocxTemplateService extraction (done, addresses F-03)

- `DocxTemplateService` is now a compatibility facade (154 added / 534 removed
  lines, `@ts-nocheck` retained). Every public method and signature is
  unchanged; `findDeepTc` became a public facade method because
  `section-27.service.ts` already called it at runtime despite the private
  declaration.
- New modules under `src/report-generator/docx/`, exported as plain functions
  (no DI, no back-import of the facade, no cycles):
  - `docx-package.ts` - `TEMPLATE_PATH`, `readPackage`, `getDocXml`,
    `parseDocXml`, `serializeDocXml`, `inventory`, `TemplateInventory`.
    Owns the only `fs`/`crypto`/`PizZip`/`xmldom` IO.
  - `docx-table.ts` - `findTablesByGridCols`, `findTableBySignature`,
    `walkEls`, `ensureDataRows`, `findDeepTc`, `closest`, `getLogicalCells`,
    `gridWidths`, `spanOf`.
  - `docx-cell.ts` - `setCellText`, `clearCell`, `clearSdtToText`,
    `setCellTextMultiline`, `setSdtCheckbox`, `getCellText`.
  - `docx-header-layout.ts` - `APTOS_BOLD_10PT`, `textWidthPt`,
    `headerBreakOffsets`, `getSectionTextWidthTwips`, `marginTwips`,
    `indentTwips`, `cellAvailTwips`, `cellFontPt`, `reflowHeaderCell`,
    `headerCellLabel`, `setHeaderCellLabel`, `normalizeHeaderCellParagraphs`,
    `normalizeTableHeader`, `normalizeAllTableHeaders`.
  - `docx-document.ts` - `applyTableTypography`, `updateCoverParagraphs`,
    `updateSectionAreaHeadings`, `updatePeriodeParagraph`,
    `cleanPlaceholdersAndTrailingSpacers`, `verifyRenderedDevices`.
- Implementations were moved, not rewritten: same algorithms, traversal order,
  constants, mutation order, error messages, and `@ts-nocheck` pragma.
  Header wrapping, table geometry, T6 numbering, T7 evidence placement, permit
  handling, Gotenberg, storage keys, API/RBAC, schema, and the canonical
  template are untouched.
- New `test/docx-template-facade.spec.ts` (6 tests) pins real delegation:
  package hash/path parity, `inventory()` equality, table lookups returning the
  same node, and byte-identical serialized output for `setCellText` and
  `normalizeAllTableHeaders` versus the extracted modules.
- New `scripts/docx-extraction-baseline.ts` (manual, Jest-ignored): runs the
  full 2.1-2.7 injection path on the canonical template from fixed fixtures in
  memory and emits deterministic hashes. It writes only the JSON file given on
  the command line; nothing is written to `generated/`.
- Equivalence evidence (pre-2D-B run vs post-2D-B run, same fixtures):
  `word/document.xml` SHA-256 identical (`59a9eabf...7de1c`, 3,163,156 bytes);
  all 73 ZIP entry names identical; every non-`document.xml` part hash
  identical; round-trip `document.xml` hash identical; measurement snapshot
  (grid widths, section width, spans, margins, indents, header label, text
  widths, cell text) identical; structure 8 tables / 5 sections / 5 page
  breaks / O=7 / N=7 / 0 placeholders identical.
- Limitation: the DOCX *container* SHA-256 is not stable across runs because
  ZIP entry timestamps are regenerated. Payload equality above is the
  meaningful bar; container bytes were never claimed to match.
- Also recorded: no genuine pre-refactor artifact survived in `generated/`
  (the Phase 2A MEDAN file names were regenerated in place), so the baseline is
  explicitly a pre-2D-B baseline produced by the unmodified pre-edit code, not
  a historical pre-refactor artifact.
- Gates: Jest 35 suites / 419 tests (was 34/413), `tsc --noEmit` 0 errors,
  `nest build` OK, `prisma validate` OK, `git diff --check` exit 0. Protected
  state unchanged: template hash `8A7667...37D8C`, `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`, `generated/` 1700 files /
  733,449,935 bytes, DB 53/37/92/987/0/31 with `audit_logs` 4897, HEAD
  `b6e3bcf`, nothing staged or committed.
- Phase 2D-C and later phases have NOT been started. `@ts-nocheck` was not
  removed, dead public methods were kept, and no further services were split.

### Phase 2D-C - First `@ts-nocheck` removal (partial F-01)

- Scope: one file only - `src/report-generator/validation/docx-structure.validator.ts`
  (92 lines). Chosen because it is a pure read-only DOM validator: no ZIP IO,
  no file writes, no mutations, and its behavior is pinned by the generation
  and fidelity tests. `docx-package.ts` was inspected first but already ships
  without `@ts-nocheck` (Phase 2D-B wrote it typed), so it was not the file to
  de-pragma.
- `// @ts-nocheck` removed from that file; it type-checks with zero errors
  without any `@ts-ignore` or new pragmas.
- Two typing changes, both behavior-neutral:
  - the inline `new (require('@xmldom/xmldom').XMLSerializer)()` call became a
    static `import { XMLSerializer } from '@xmldom/xmldom'` (same class, same
    output, better typing);
  - the one unavoidable cast is now explicit and documented at the serializer
    boundary: `doc as unknown as XmlNode`, because the public signature keeps
    lib.dom `Document` while the generator passes an `@xmldom/xmldom`
    `Document`. The two implementations overlap on everything this validator
    uses; no other cast or `any` was introduced.
- Left as-is deliberately: the unused `grids` expression
  (`doc.documentElement.innerHTML ? [] : []`) is dead code that was already
  elided by the compiler; removing it would be an unrelated cleanup.
- Gates (exit codes verified): focused DOCX suites 8 suites / 71 tests passed;
  full backend 35 suites / 419 tests passed; `tsc --noEmit` 0 errors;
  `nest build` OK; `prisma validate` OK; `git diff --check` exit 0.
- DOCX equivalence re-checked with `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes), all
  non-document parts identical, measurement snapshot identical, structure
  8/5/5 with O=7 N=7 and 0 placeholders.
- Protected state unchanged: template `8A7667...37D8C`, `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`, `generated/` 1700 files /
  733,449,935 bytes, DB 53/37/92/987/0/31 + 4897 audit rows, HEAD `b6e3bcf`,
  nothing staged or committed.
- F-01 remains OPEN. Twelve files under `src/report-generator/` still carry
  `@ts-nocheck`: `docx-template.service.ts`, `permit.service.ts`,
  `report-generator.controller.ts`, `report-generator.module.ts`,
  `report-generator.service.ts`, `section/section-21..27.service.ts` (7), and
  `validation/docx-fidelity.validator.ts`. No further file was typed in this
  phase, and Phase 2D-D has not been started.

### Phase 2D-D - Second `@ts-nocheck` removal (partial F-01)

- Scope: one file only - `src/report-generator/validation/docx-fidelity.validator.ts`
  (68 lines). Selected over the smaller controller/module files because those
  are transport/DI wiring with nothing left to type, while this validator is
  the direct sibling of the 2D-C file: same pure read-only DOM checks, same
  `@xmldom/xmldom` serializer boundary, no IO, no mutation, and it runs on
  every generated DOCX (pre/post validation), so the generation tests pin it.
- `// @ts-nocheck` removed; the file type-checks with zero errors and no
  `@ts-ignore` or new pragmas. Two behavior-neutral typing changes only:
  - inline `require('@xmldom/xmldom').XMLSerializer` replaced by a static
    `import { XMLSerializer }` (same class, same serialized string);
  - one documented boundary cast `doc as unknown as XmlNode`, identical to the
    2D-C pattern, because the public signature keeps lib.dom `Document` while
    callers pass an `@xmldom/xmldom` Document.
- No algorithm, message, threshold, or check ordering changed. The redundant-
  but-harmless `as Element` narrowing casts were left untouched (not `any`).
- Gates (exit codes verified): focused DOCX suites 8 suites / 71 tests passed;
  full backend 35 suites / 419 tests passed; `tsc --noEmit` 0 errors;
  `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, all non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders.
- Fixture caveat: `test/docx-fidelity.spec.ts` validates the existing
  `generated/R-MARS_REGION-I_LAMPUNG_21-Agu-2026_20-Sep-2026_v2.docx`
  artifact, not a fresh render. The fresh-render check in this phase is the
  extraction harness (in-memory, fixed fixtures), not a visual review.
- Integrity re-verified after the change: template `8A7667...37D8C`;
  `web/temp_fe_out.txt` 0 bytes at `2026-10-12T13:28:59.2926155+07:00`;
  `generated/` 1700 files / 733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897
  audit rows; HEAD `b6e3bcf`; staged 0; no commits.
- F-01 still OPEN, now 12 files (the earlier Phase 2D-C note said "twelve" but
  the actual count was 13; corrected here). Remaining: `docx-template.service.ts`,
  `permit.service.ts`, `report-generator.controller.ts`,
  `report-generator.module.ts`, `report-generator.service.ts`,
  `section/section-21..27.service.ts` (7). Phase 2D-E not started.

### Phase 2D-E - Third `@ts-nocheck` removal (partial F-01)

- Scope: one file only - `src/report-generator/section/section-22.service.ts`
  (46 lines, T3 "Call Activities"). Chosen over the smaller
  `report-generator.controller.ts` (17) and `report-generator.module.ts` (40)
  because those two are transport/DI wiring whose members are already fully
  typed by their decorators and dependencies, so de-pragmaing them would add
  no checked surface. Section 22 was the smallest remaining file that owned a
  real untyped boundary (`reportDevices: any[]`).
- `// @ts-nocheck` removed; file type-checks with zero errors, no `@ts-ignore`
  or new pragmas.
- One type-only change: a narrow `S22Device = { aliasRaw: string;
  subscribeNumberRaw: string }` declared and used for the `inject` device
  parameter, replacing `any[]`. This is exactly the snapshot surface the
  section reads; callers pass the full `ReportDevice` records, which remain
  assignable. No method renamed, no runtime code touched, no cast added.
- No change to row expansion, cell writes, the Total row handling, the
  `verifyRenderedDevices` guard, error message, or output ordering.
- Gates (exit codes verified): focused suites 9 suites / 84 tests passed;
  full backend 35 suites / 419 tests passed with `jest exit=0`. The first full
  run printed the known intermittent "worker process failed to exit
  gracefully" warning (previously seen in Phase 2C) while still reporting
  419/419; the immediate re-run was clean with exit 0.
- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, all non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders. Caveat: the harness passes device fixtures through `as any`,
  so it proves output equivalence, not the new parameter type; the type is
  exercised by `tsc` only (the real generation path needs the DB).
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897 audit rows; HEAD
  `b6e3bcf`; staged 0; no commits. Working tree went from 98 to 99 entries
  because this file was previously clean and is now modified.
- F-01 remains OPEN with 11 files: `docx-template.service.ts`,
  `permit.service.ts`, `report-generator.controller.ts`,
  `report-generator.module.ts`, `report-generator.service.ts`,
  `section/section-21.service.ts`, `section/section-23..27.service.ts` (5).
  Phase 2D-F not started.

### Phase 2D-F - Fourth `@ts-nocheck` removal (partial F-01)

- Scope: one file only - `src/report-generator/section/section-23.service.ts`
  (T4 "Device Managements", ~84 lines). Compared against the other remaining
  candidates: the controller/module files are already fully typed via
  decorators, `section-21` needs a wider device + row surface, and
  `section-24/25/26/27` each own more untyped surface (checkbox SDTs, zip
  relationships, or evidence media). Section 23 de-pragmas cleanly and only
  consumes `aliasRaw` from each device.
- `// @ts-nocheck` removed; the file type-checks with zero errors, no
  `@ts-ignore`, no new pragma.
- One type-only change: declared `S23Device = { aliasRaw: string }` and used it
  for the `inject` device parameter in place of `any[]`. All existing callers
  pass full `ReportDevice` snapshots and stay assignable; no cast was needed or
  added.
- No change to the header normalisation (GSM 80% label + reflow), row
  expansion, per-column writes, surplus clearing, or the
  `verifyRenderedDevices` guard.
- Gates (exit codes verified): focused suites 6 suites / 64 tests passed;
  full backend 35 suites / 419 tests with `jest exit=0`; `tsc --noEmit` exit 0;
  `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, all non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders. Fixture caveat: the harness passes devices as `any`, so it
  proves output equivalence, not the new parameter type; the type is checked
  by `tsc` only because the real generation path needs the database. No visual
  inspection performed.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897 audit rows; HEAD
  `b6e3bcf`; staged 0; no commits; working tree still 99 entries (this file was
  already in the dirty set from R-01-7).
- F-01 remains OPEN with 10 files: `docx-template.service.ts`,
  `permit.service.ts`, `report-generator.controller.ts`,
  `report-generator.module.ts`, `report-generator.service.ts`,
  `section/section-21.service.ts`, `section/section-24..27.service.ts` (4).
  Phase 2D-G not started.

### Phase 2D-G - Fifth `@ts-nocheck` removal (partial F-01)

- Scope: one file only - `src/report-generator/section/section-21.service.ts`
  (T2 "Preventive Schedules"). It is the same shape as sections 22/23 already
  typed: device array plus row array, all writes through the typed facade, no
  ZIP, no IO. The remaining alternatives are higher risk: `section-24` owns
  checkbox SDT flipping, `section-25` owns free-entry row growth plus SDT
  unwrapping, `section-26` mutates ZIP relationships (`zip: any`), `section-27`
  owns media parts and `findDeepTc`, and `report-generator.service.ts` /
  `docx-template.service.ts` / `permit.service.ts` are the orchestration core.
- `// @ts-nocheck` removed; file type-checks with zero errors, no `@ts-ignore`,
  no new pragma.
- One type-only change: declared `S21Device = { aliasRaw: string }` and used it
  for the `inject` device parameter in place of `any[]`. Callers pass full
  `ReportDevice` snapshots and remain assignable; no cast added.
- No change to header typo correction (`Jawal` -> `Jadwal`), row expansion,
  date-column compaction, multiline description handling, surplus clearing, or
  the `verifyRenderedDevices` guard.
- Gates (exit codes verified): focused suites 5 suites / 57 tests passed;
  full backend 35 suites / 419 tests with `jest exit=0`; `tsc --noEmit` exit 0;
  `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, all non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders. Fixture caveat unchanged: the harness passes devices as `any`,
  so the new parameter type is validated by `tsc` only; no fresh DB-backed
  generation and no visual inspection were performed.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897 audit rows; HEAD
  `b6e3bcf`; staged 0; no commits; working tree still 99 entries.
- F-01 remains OPEN with 9 files: `docx-template.service.ts`,
  `permit.service.ts`, `report-generator.controller.ts`,
  `report-generator.module.ts`, `report-generator.service.ts`,
  `section/section-24..27.service.ts` (4). Phase 2D-H not started.

### Phase 2D-H - Sixth `@ts-nocheck` removal (partial F-01)

- Scope: one file only - `src/report-generator/section/section-24.service.ts`
  (T5 "Preventive Inspections", checkbox SDTs). The SDT boundary did not need
  any new typing: every checkbox mutation already goes through the typed
  facade (`setSdtCheckbox`, `getLogicalCells`, `setCellText`), so the only
  untyped surface was the device parameter. `section-25` needs SDT unwrapping
  plus free-entry row growth, `section-26` mutates ZIP relationships
  (`zip: any`), and `section-27` owns media parts - all higher risk.
- `// @ts-nocheck` removed; file type-checks with zero errors, no `@ts-ignore`,
  no new pragma.
- One type-only change: declared `S24Device = { aliasRaw: string }` and used it
  for the `inject` device parameter in place of `any[]`. Callers pass full
  `ReportDevice` snapshots and remain assignable; no cast added.
- No change to checkbox flipping (flag + Wingdings sym), the 16-cell row
  assertion, O/N mapping, surplus clearing, or the `verifyRenderedDevices`
  guard.
- Gates (exit codes verified): focused suites 5 suites / 57 tests passed;
  full backend 35 suites / 419 tests with `jest exit=0`; `tsc --noEmit` exit 0;
  `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, all non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders. Fixture caveat unchanged: devices pass through `any`, so the
  new parameter type is validated by `tsc` only. No fresh DB-backed generation
  and no visual inspection were performed.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897 audit rows; HEAD
  `b6e3bcf`; staged 0; no commits. Working tree went from 99 to 100 entries
  because this file was previously clean.
- F-01 remains OPEN with 8 files: `docx-template.service.ts`,
  `permit.service.ts`, `report-generator.controller.ts`,
  `report-generator.module.ts`, `report-generator.service.ts`,
  `section/section-25..27.service.ts` (3). Phase 2D-I not started.

### Phase 2D-I - Seventh `@ts-nocheck` removal (partial F-01)

- Scope: one file only - `src/report-generator/section/section-25.service.ts`
  (T6 "Corrective Maintenances"). Verification before editing showed this file
  had no suppressed type errors at all: it declares `S25Row`, takes
  `(doc: Document, rows?: S25Row[])`, and routes every SDT unwrap
  (`clearCell`, `clearSdtToText`), free-entry row growth (`ensureDataRows`),
  multiline write, and numbering strip through the already-typed facade. There
  was no `any`, no ZIP access, and no device parameter.
- Because no error was being suppressed, the change is a pure pragma removal:
  `// @ts-nocheck` deleted, nothing else added. No casts, no `@ts-ignore`, no
  new pragma, no helper type needed.
- No change to free-entry row growth, surplus-row clearing, the T6 `No`
  numbering behaviour (`isNumberCell`), the date-SDT unwrap that prevents the
  `2025-02-20` default from leaking, or the empty-report clearing rule.
- Gates (exit codes verified): focused suites 5 suites / 57 tests passed
  (includes `section-25-numbering`); full backend 35 suites / 419 tests with
  `jest exit=0`; `tsc --noEmit` exit 0; `nest build` exit 0;
  `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, all non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders. Fixture caveat unchanged: fixed in-memory fixtures with some
  `as any`; this is structural equivalence only - no fresh DB-backed
  generation and no visual inspection.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897 audit rows; HEAD
  `b6e3bcf`; staged 0; no commits; working tree still 100 entries (the file was
  already dirty from R-01-7).
- F-01 remains OPEN with 7 files: `docx-template.service.ts`,
  `permit.service.ts`, `report-generator.controller.ts`,
  `report-generator.module.ts`, `report-generator.service.ts`,
  `section/section-26.service.ts`, `section/section-27.service.ts`.
  Phase 2D-J not started.

### Phase 2D-J - Eighth `@ts-nocheck` removal (partial F-01)

- Scope: one file only - `src/report-generator/section/section-27.service.ts`
  (T7 evidence media: media parts, `document.xml.rels` rewriting, inline
  DrawingML). Verification before editing showed the pragma suppressed no
  real errors: the only untyped surface was four private helpers taking
  `zip: any` plus `reportDevices: any[]`. `PizZip` already ships accurate
  types consumed by the typed facade (`loadZip(): { zip: PizZip }`,
  `getDocXml(zip: PizZip)`), so the pragma was hiding `any`, not mismatches.
- Change: removed `// @ts-nocheck`; added `import PizZip from 'pizzip'`;
  added local `S27Device = { aliasRaw: string }`; retyped
  `inject(doc, reportDevices: S27Device[], evidences?: S27Evidence[],
  zip?: PizZip)`; retyped `readRels`/`writeRels`/`nextMediaName`/
  `addImagePart` from `zip: any` to `zip: PizZip`. No casts added, no
  `@ts-ignore`, no new pragma, no `any` introduced (four `any`s removed).
- Behaviour untouched: media naming (`imageN.ext`), `rId` allocation,
  relationship XML rewrite, `w:tblpPr` removal, row growth/clearing,
  anchor-vs-no-anchor image insertion, stacked-image line breaks, and the
  `verifyRenderedDevices` no-silent-loss assertion are byte-identical.
- Gates (exit codes verified): focused suites 5 suites / 44 tests passed
  (includes `section-27-evidence`); full backend 35 suites / 419 tests with
  `jest exit=0`; `tsc --noEmit` exit 0; `nest build` exit 0;
  `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders. Fixture caveat unchanged: fixed in-memory fixtures with some
  `as any`; this is structural equivalence only. The harness does not exercise
  typed production callers (the generator still passes `any` through its own
  pragma), fresh DB-backed generation, or visual fidelity.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897 audit rows; HEAD
  `b6e3bcf`; staged 0; no commits; working tree still 100 entries (file was
  already dirty from R-01-3).
- F-01 remains OPEN with 6 files: `docx-template.service.ts`,
  `permit.service.ts`, `report-generator.controller.ts`,
  `report-generator.module.ts`, `report-generator.service.ts`,
  `section/section-26.service.ts`. Phase 2D-K not started.

### Phase 2D-K - Ninth `@ts-nocheck` removal (partial F-01)

- Scope: one file only - `src/report-generator/section/section-26.service.ts`
  (T6/2.6 Sharepoint schedule link). Verification before editing showed the
  pragma hid no real mismatches: `url`/`displayName` were already
  `string | null` and the only untyped surface was `zip: any` on `inject`
  plus `removeExternalRel`/`retargetExternalRel`. The typed facade already
  exposes `PizZip` (`loadZip(): { zip: PizZip }`).
- Change: removed `// @ts-nocheck`; added `import PizZip from 'pizzip'`;
  retyped the three signatures from `zip: any` to `zip: PizZip`. No casts
  added, no `@ts-ignore`, no new pragma, no `any` introduced (three removed).
- Behaviour untouched: hyperlink detection, empty-report unwrap that drops
  the sample external relationship, supplied-URL retarget with `&amp;`/
  `&quot;`/`&lt;` escaping, best-effort `try/catch`, and paragraph ordering
  are unchanged.
- Gates (exit codes verified): focused suites 4 suites / 35 tests passed
  (`integration-report-generation`, `r017-permit-embed`, `docx-fidelity`,
  `t71-row-expansion`; no section-26-specific spec exists); full backend
  35 suites / 419 tests with `jest exit=0`; `tsc --noEmit` exit 0;
  `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders. Fixture caveat unchanged: fixed in-memory fixtures with some
  `as any`; structural equivalence only - no typed production-caller
  coverage, no fresh DB-backed generation, no visual DOCX/PDF inspection.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897 audit rows; HEAD
  `b6e3bcf`; staged 0; no commits. Working tree went 100 to 101 entries
  because this file was previously clean.
- F-01 remains OPEN with 5 files: `docx-template.service.ts`,
  `permit.service.ts`, `report-generator.controller.ts`,
  `report-generator.module.ts`, `report-generator.service.ts`.
  Phase 2D-L not started.

### Phase 2D-L - Tenth `@ts-nocheck` removal (partial F-01)

- Scope: one file only - `src/report-generator/permit.service.ts`
  (permit image replacement/removal inside the generated DOCX). This file is
  untracked in the working tree, so review was content-based rather than via
  `git diff`.
- Verification before editing: `apply`/`pdfPermits` already used
  `PermitPayload`; the only untyped surface was `zip: any` on `apply` plus the
  four private ZIP helpers. `xmldom` `Document`/`Element` were already
  imported, so no DOM typing gap existed. The pragma hid `any`, not mismatches.
- Change: removed `// @ts-nocheck`; added `import PizZip from 'pizzip'`;
  retyped `apply`, `readRels`, `dropMediaIfUnused`, `nextMediaName`, and
  `addImagePart` from `zip: any` to `zip: PizZip`. No casts added, no
  `@ts-ignore`, no new pragma, no `any` introduced (five removed). The existing
  runtime `require('@xmldom/xmldom').XMLSerializer` call was left untouched.
- Behaviour untouched: body-level drawing host discovery, `mc:Choice` run
  walk-up, permit kind filtering, unused-relationship/media cleanup, media
  naming, `rId` allocation, frame rescaling, and `pdfPermits` are unchanged.
- Gates (exit codes verified): focused suites 4 suites / 37 tests passed
  (`r017-permit-embed`, `integration-report-generation`, `docx-fidelity`,
  `report-artifact-store`); full backend 35 suites / 419 tests with
  `jest exit=0`; `tsc --noEmit` exit 0; `nest build` exit 0;
  `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders. Fixture caveat unchanged: fixed in-memory fixtures with some
  `as any`; structural equivalence only - no typed production-caller coverage,
  no fresh DB-backed generation, no visual DOCX/PDF inspection.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897 audit rows; HEAD
  `b6e3bcf`; staged 0; no commits; working tree unchanged at 101 entries.
- F-01 remains OPEN with 4 files: `docx-template.service.ts`,
  `report-generator.controller.ts`, `report-generator.module.ts`,
  `report-generator.service.ts`. Phase 2D-M not started.

### Phase 2D-M - Eleventh `@ts-nocheck` removal (partial F-01)

- Scope: one file only - `src/report-generator/report-generator.module.ts`.
  Confirmed the file is pure Nest metadata: 2 module imports, 15 class
  providers, 2 controllers, 2 exports, no factory providers, no injection
  tokens, no dynamic module, no circular import, and no type-only import
  ambiguity. Nothing was actually being suppressed.
- Change: deleted `// @ts-nocheck`. Nothing else added - no casts, no
  `@ts-ignore`, no new pragma, no `any`. Provider/controller/export lists,
  ordering, and DI behaviour untouched. Pre-existing mixed LF/CRLF endings in
  this file were left exactly as found.
- Gates (exit codes verified): focused suites 3 suites / 32 tests passed
  (`integration-report-generation`, `report-artifact-store`,
  `docx-fidelity`); full backend 35 suites / 419 tests with `jest exit=0`;
  `tsc --noEmit` exit 0; `nest build` exit 0; `prisma validate` exit 0;
  `git diff --check` exit 0.
- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders. Evidence is informational only here: a module-metadata typing
  change cannot alter document output, and the harness uses fixed in-memory
  fixtures with some `as any` - it does not prove typed production callers,
  fresh DB-backed generation, or visual DOCX/PDF fidelity.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897 audit rows; HEAD
  `b6e3bcf`; staged 0; no commits; working tree unchanged at 101 entries.
- F-01 remains OPEN with 3 files: `docx-template.service.ts`,
  `report-generator.controller.ts`, `report-generator.service.ts`.
  Phase 2D-N not started.

### Phase 2D-N - Twelfth `@ts-nocheck` removal (partial F-01)

- Scope: one file only - `src/report-generator/report-generator.controller.ts`.
  Verified before editing that the pragma suppressed nothing: the throttle
  constants are `number`, `@nestjs/throttler@6.7.1` declares
  `Throttle(options: Record<string, ThrottlerMethodOrControllerOptions>)` with
  `limit?`/`ttl?` as `Resolvable<number>`, and `generateReportDocx(reportId:
  string)` has a visible promise signature despite its own file being pragma'd.
- Change: deleted `// @ts-nocheck`. Nothing else added - no casts, no
  `@ts-ignore`, no new pragma, no `any`, no type annotations needed. Route,
  HTTP method, `@Roles('ADMIN','PIC')`, `@Throttle`, guards, DI constructor,
  and return expression are unchanged.
- Gates (exit codes verified): focused suites 3 suites / 39 tests passed
  (`report-generator-persistence`, `report-workflow`, `docx-fidelity`); full
  backend 35 suites / 419 tests with `jest exit=0`; `tsc --noEmit` exit 0;
  `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders. Evidence is informational only for a controller typing change
  and uses fixed in-memory fixtures with some `as any`; it does not prove typed
  production callers, fresh DB-backed generation, or visual DOCX/PDF fidelity.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897 audit rows; HEAD
  `b6e3bcf`; staged 0; no commits. Working tree went 101 to 102 entries
  because this file was previously clean.
- F-01 remains OPEN with 2 files: `docx-template.service.ts`,
  `report-generator.service.ts`. Phase 2D-O not started.

### Phase 2D-O - Thirteenth `@ts-nocheck` removal (partial F-01)

- Scope: one file only - `src/report-generator/docx-template.service.ts`, the
  2D-B compatibility facade. Verified the file suppresses nothing: every
  delegate signature matches its typed implementation in `docx/*`, and the
  facade's lib.dom `Document`/`Element` types are the same ones those modules
  declare, so no xmldom/lib boundary cast was needed.
- Change: deleted `// @ts-nocheck`; removed the now-false doc-comment sentence
  "`@ts-nocheck` is intentionally retained for this phase." No signatures,
  bodies, imports, or behaviour changed. No casts, no `@ts-ignore`, no new
  pragma, no `any`, no type annotations added.
- Gates (exit codes verified): focused suites 5 suites / 51 tests passed
  (`docx-template-facade`, `docx-fidelity`, `r017-header-typography`,
  `section-23-header`, `t71-row-expansion`); full backend 35 suites / 419
  tests with `jest exit=0`; `tsc --noEmit` exit 0; `nest build` exit 0;
  `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders. Fixture caveat unchanged: fixed in-memory fixtures with some
  `as any`; structural equivalence only - no typed production-caller coverage,
  no fresh DB-backed generation, no visual DOCX/PDF inspection.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897 audit rows; HEAD
  `b6e3bcf`; staged 0; no commits; working tree unchanged at 102 entries.
- F-01 remains OPEN with 1 file: `report-generator.service.ts`.
  Phase 2D-P not started.

### Phase 2D-Q - XML Document Type Alignment (prepares F-01 final step)

- Scope: complete DOCX subsystem to use `@xmldom/xmldom` as canonical XML DOM
  type, removing the two dishonest bridges in `docx-package.ts` and making all
  downstream files consistent. Modified files:
  - `src/report-generator/docx/docx-package.ts` (import type Document; removed
    `as unknown as Document` and `doc as any`)
  - `src/report-generator/docx/docx-table.ts` (import type Document, Element)
  - `src/report-generator/docx/docx-cell.ts` (import type Document, Element)
  - `src/report-generator/docx/docx-document.ts` (import type Document, Element)
  - `src/report-generator/docx/docx-header-layout.ts` (import type Document,
    Element, Node)
  - `src/report-generator/docx-template.service.ts` (import type Document,
    Element)
  - `src/report-generator/section/section-21..27.service.ts` (7 files, each
    import type Document, Element)
  - `src/report-generator/validation/docx-structure.validator.ts` (import
    type Document, Element, Node as XmlNode; removed dead
    `const grids = [...doc.documentElement.innerHTML ? [] : []]`)
  - `src/report-generator/validation/docx-fidelity.validator.ts` (import type
    Document, Element, Node as XmlNode)
  - `test/docx-fidelity.spec.ts` (import type Document, Element; removed
    `@ts-nocheck` and double casts; fixed two `firstChild` null checks)
  - `test/t7-correction.spec.ts` (import type Document, Element)

- No new casts, `any`, `@ts-ignore`, or suppressions added. The only
  dishonest assertions removed were the two in `docx-package.ts`; the dead
  `innerHTML` line in `docx-structure.validator.ts` was genuinely unused
  (`grids` never referenced) and removed with no behavior change.

- Gates (exit codes verified): focused suites 10 suites / 88 tests passed;
  full backend 35 suites / 419 tests with `jest exit=0`; `tsc --noEmit`
  exit 0; `nest build` exit 0; `prisma validate` exit 0; `git diff --check`
  exit 0.

- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders. Fixture caveat unchanged: fixed in-memory fixtures with some
  `as any`; structural equivalence only - no typed production-caller coverage,
  no fresh DB-backed generation, no visual DOCX/PDF inspection.

- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897 audit rows; HEAD
  `b6e3bcf`; staged 0; no commits; working tree 104 entries.

- F-01 remains OPEN with 1 file: `report-generator.service.ts`.
  Phase 2D-P not retried.

### Phase 2D-R - Final @ts-nocheck removal (F-01 COMPLETE)

- Scope: one file only - `src/report-generator/report-generator.service.ts`.
  A reversible diagnostic first backed up the file byte-for-byte, removed the
  pragma, ran `tsc --noEmit`, then restored and verified the hash matched. The
  diagnostic produced **zero diagnostics** because Phase 2D-Q had already
  aligned the DOCX subsystem to `@xmldom/xmldom` types, resolving the earlier
  TS2345 at `permit.apply()`. All remaining explicit `any`s in this file are
  legal TypeScript and were never suppressed by the pragma; they remain as
  intentional boundary markers for untyped assembly sections, device snapshots,
  and PizZip `.generate()`.
- Change: deleted `// @ts-nocheck` (line 1). No other edits. No casts, no
  `@ts-ignore`, no new pragma, no `any` introduced. Runtime behavior, OOXML
  output, storage writes, database transactions, and error handling unchanged.
- Gates (exit codes verified): focused suites 4 suites / 37 tests passed
  (`report-generator-persistence`, `report-workflow`, `r017-permit-embed`,
  `report-artifact-store`); full backend 35 suites / 419 tests with
  `jest exit=0`; `tsc --noEmit` exit 0; `nest build` exit 0;
  `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX equivalence via `scripts/docx-extraction-baseline.ts`:
  `word/document.xml` SHA-256 still `59a9eabf...7de1c` (3,163,156 bytes),
  73 entries with the same entry-list hash, non-document parts identical,
  measurement snapshot identical, structure 8/5/5 with O=7 N=7 and 0
  placeholders. Fixture caveat unchanged: fixed in-memory fixtures with some
  `as any`; structural equivalence only - no typed production-caller coverage,
  no fresh DB-backed generation, no visual DOCX/PDF inspection.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; DB 53/37/92/987/0/31 plus 4897 audit rows; HEAD
  `b6e3bcf`; staged 0; no commits; working tree unchanged at 104 entries.
- Remaining `@ts-nocheck` count: **0**.
- **F-01 is COMPLETE.** Nothing was staged or committed.

### Phase 2E-B - First test pragma removal (test type-safety cleanup)

- Scope: one file only - `test/section-25-numbering.spec.ts`. Removed the
  vestigial `// @ts-nocheck` directive and added
  `import type { Document, Element } from '@xmldom/xmldom'` to resolve the
  global-vs-xmldom type mismatch that ts-jest enforces (the 2E-A audit's
  project-wide `tsc` did not surface this because `tsc -p tsconfig.json`
  excludes `test/` from compilation; ts-jest compiles each test file
  independently with stricter checking).
- No test assertions, fixture behavior, helper logic, or runtime test code
  changed. Only the pragma line was deleted and one type-only import added.
- Gates (exit codes verified): focused test 1 suite / 6 tests passed; full
  backend 35 suites / 419 tests with `jest exit=0`; `tsc --noEmit` exit 0;
  `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX harness not run: this phase modified only a test file with no
  production code changes, so structural output cannot differ.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; HEAD `b6e3bcf`; staged 0; no commits.
- Remaining test-file `@ts-nocheck` count: **5** (`r017-header-typography`,
  `r017-permit-embed`, `section-23-header`, `section-27-evidence`,
  `t71-row-expansion`). Source-tree `@ts-nocheck` count remains **0**.
- Nothing was staged or committed. No production files modified.

### Phase 2H-C - CSP runtime verification and configuration audit

- **Defect found and fixed**: CSP `connect-src` fallback mismatch. The middleware used empty string fallback for `NEXT_PUBLIC_API_URL` while the API client defaulted to `http://localhost:3100`. If the env var was unset, CSP would block API calls that the client would attempt. Fixed by aligning middleware fallback to match API client default (`http://localhost:3100`).
- **Defect found and fixed**: `upgrade-insecure-requests` directive applied unconditionally, which could cause issues in development with HTTP localhost. Made conditional on `NODE_ENV === 'production'`.
- **Browser verification**: NOT performed. No browser testing tools (Playwright, Puppeteer, Cypress) are installed in the repository. Manual browser verification procedure: (1) Start frontend with `npm run dev`, (2) Open DevTools Console, (3) Navigate to /login, /dashboard, /reports, (4) Check for CSP violation messages, (5) Verify API calls succeed in Network tab, (6) Test document download flow.
- Files modified:
  - `web/src/middleware.ts` — Aligned connect-src fallback with API client; made upgrade-insecure-requests production-only.
  - `web/src/test/csp-headers.test.ts` — Updated upgrade-insecure-requests test to be environment-aware; added connect-src API origin test.
- Gates (exit codes verified): CSP tests 1 file / 10 tests passed; full frontend suite 12 files / 105 tests passed; frontend `tsc --noEmit` exit 0; frontend `eslint` exit 0; backend 35 suites / 424 tests with `jest exit=0`; `git diff --check` exit 0.
- Integrity verified: template `8A7667...37D8C`; `web/temp_fe_out.txt` 0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files / 733,449,935 bytes; HEAD `b6e3bcf`; staged 0; no commits.
- Source-tree `@ts-nocheck` count: **0**. Test-tree count: **0**.
- Remaining risks: `'unsafe-inline'` in script-src remains (required by Next.js App Router). Browser testing recommended before production to validate no legitimate resources blocked. CSRF protection remains SameSite=Lax based.
- Nothing was staged or committed.

### Phase 2H-B - Next.js frontend Content Security Policy

- Implemented restrictive CSP and additional security headers via Next.js middleware (`web/src/middleware.ts`).
- **CSP directives**:
  - `default-src 'self'` — all resources default to same-origin only
  - `script-src 'self' 'unsafe-inline'` — `'unsafe-inline'` required by Next.js App Router hydration scripts; no external scripts loaded
  - `style-src 'self' 'unsafe-inline'` — Tailwind CSS generates deterministic styles; no external stylesheets
  - `img-src 'self' data: blob:` — supports inline images and blob URLs for document previews
  - `font-src 'self'` — no external font CDNs used
  - `connect-src 'self' <NEXT_PUBLIC_API_URL>` — restricts API calls to configured backend origin; dynamically reads env var
  - `object-src 'none'` — blocks Java applets, Flash, and other plugin embeddings
  - `base-uri 'self'` — prevents base tag hijacking
  - `frame-ancestors 'none'` — prevents clickjacking (equivalent to X-Frame-Options: DENY)
  - `form-action 'self'` — restricts form submissions to same origin
  - `upgrade-insecure-requests` — auto-upgrades HTTP to HTTPS in production
- **Additional security headers added**:
  - `X-Content-Type-Options: nosniff` — prevents MIME-type sniffing
  - `X-Frame-Options: DENY` — defense-in-depth against framing
  - `Referrer-Policy: strict-origin-when-cross-origin` — limits referrer leakage
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()` — disables sensitive browser APIs
- **Design rationale**: Middleware-based implementation ensures headers apply to all page responses. `connect-src` dynamically includes `NEXT_PUBLIC_API_URL` to support cross-origin API deployments without hardcoding origins. No nonce infrastructure required — compatible with Next.js static generation and caching.
- Files modified:
  - `web/src/middleware.ts` — Added CSP header generation and security headers to all responses.
  - `web/src/test/csp-headers.test.ts` — New test file with 9 focused CSP verification tests.
- Gates (exit codes verified): frontend CSP tests 1 file / 9 tests passed; full frontend suite 12 files / 104 tests passed; frontend `tsc --noEmit` exit 0; frontend `eslint` exit 0; backend 35 suites / 424 tests with `jest exit=0`; `git diff --check` exit 0.
- Browser verification: NOT performed. Tests verify header presence and directive content but do not validate runtime browser enforcement. Manual browser testing recommended before production deployment to confirm no legitimate resources are blocked.
- Integrity verified: template `8A7667...37D8C`; `web/temp_fe_out.txt` 0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files / 733,449,935 bytes; HEAD `b6e3bcf`; staged 0; no commits.
- Source-tree `@ts-nocheck` count: **0**. Test-tree count: **0**.
- Remaining risks: `'unsafe-inline'` in script-src is required by Next.js App Router but weakens XSS protection compared to nonce-based CSP. This is an accepted trade-off for compatibility. CSRF risk remains mitigated by SameSite=Lax cookies + internal deployment model.
- Deployment requirement: `NEXT_PUBLIC_API_URL` must be set correctly in production for `connect-src` to allow API calls.
- Nothing was staged or committed.

### Phase 2H - Endpoint and authentication hardening

- **P1-04 JWT secret fallback removed**: Both `jwt.strategy.ts` and `auth.module.ts` previously fell back to a hardcoded weak secret when `JWT_SECRET` was unset or placeholder in non-production environments. Now both fail fast with explicit error messages if `JWT_SECRET` is missing or matches known placeholders. Production validation in `env-validation.ts` remains unchanged. Test environment uses `test/setup-env.js` to provide a test-only secret via Jest `setupFiles`.
- **P1-03 /generate-docx endpoint hardened**: `ReportGeneratorController.generate()` previously called `ReportGeneratorService.generateReportDocx()` directly, bypassing workflow safeguards (concurrency guard, validation pre-check, reuse detection, audit logging). Now routes through `ReportWorkflowService.generateReport()` using a token-based injection (`REPORT_WORKFLOW_SERVICE`) with `forwardRef` to avoid circular module dependency. Both `/reports/:id/generate` and `/reports/:id/generate-docx` now enforce identical authorization, concurrency, validation, audit, and transaction behavior.
- **P2-04 CSRF**: Deferred. App uses JWT cookies with `sameSite: lax` which is acceptable for internal VPN deployment. Adding CSRF tokens would require frontend changes.
- **P2-05 CSP**: Documented as deployment requirement. API serves JSON only; CSP should be configured on the Next.js frontend, not the API. Current `contentSecurityPolicy: false` in helmet is correct for a JSON-only API.
- **Token revocation**: Not implemented. 8-hour token lifetime with cookie clearing on logout is sufficient for internal use. No schema migration justified.
- Files modified:
  - `src/auth/jwt.strategy.ts` — Removed fallback secret; fail fast on missing/placeholder.
  - `src/auth/auth.module.ts` — Same removal of fallback secret.
  - `src/report-generator/report-generator.controller.ts` — Routes through workflow service instead of direct generator call.
  - `src/report-generator/report-generator.module.ts` — Added forwardRef import of ReportsModule and token provider for workflow service.
  - `jest.config.js` — Added setupFiles for test environment JWT_SECRET.
  - `test/setup-env.js` — New file providing test-only JWT_SECRET.
- Gates (exit codes verified): security tests 1 suite / 24 tests passed; workflow tests 1 suite / 16 tests passed; persistence tests 1 suite / 7 tests passed; full backend 35 suites / 424 tests with `jest exit=0`; `tsc --noEmit` exit 0; `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- Integrity verified: template `8A7667...37D8C`; `web/temp_fe_out.txt` 0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files / 733,449,935 bytes; HEAD `b6e3bcf`; staged 0; no commits.
- Source-tree `@ts-nocheck` count: **0**. Test-tree count: **0**.
- Phase 2G-B transaction/cleanup and 2G-C assembly error handling tests continue to pass.
- Deployment requirement: `JWT_SECRET` must be set in ALL environments (dev, staging, production). No fallback exists.
- Nothing was staged or committed.

### Phase 2G-C - Report assembly error handling

- Removed unsafe `.catch(() => [])` and `.catch(() => null)` patterns from all 7 period-data queries in `ReportAssemblyService.assemble()`.
- **Root cause**: Silent catch blocks treated database connection failures identically to legitimately absent data, potentially producing incomplete reports that passed validation.
- **Classification**: All 7 queries (schedules, durations, managements, inspections, corrective, scheduleLink, evidences) are for optional period data that may legitimately be absent. However, a query *failure* (DB down, timeout, etc.) is an infrastructure error that must propagate, not be silently converted to empty results.
- **Implementation**: Removed all 7 `.catch()` wrappers. Database errors now propagate to the caller (`ReportGeneratorService.generateReportDocx()`), which already catches generator errors and maps them to appropriate HTTP responses via `WorkflowFailureCode`. Legitimate absence (empty result set, null from `findUnique`) continues to work correctly — Prisma returns empty arrays/null for missing records without throwing.
- Files modified:
  - `src/report-assembly/report-assembly.service.ts` — Removed 7 `.catch()` wrappers from lines 27-33.
  - `test/report-assembly.spec.ts` — Extended `FakePrisma` with `queryFails` option; added 2 new tests: error propagation and legitimate absence handling.
- Gates (exit codes verified): focused assembly tests 1 suite / 14 tests passed; generator persistence 1 suite / 7 tests passed; workflow 1 suite / 16 tests passed; full backend 35 suites / 424 tests with `jest exit=0`; `tsc --noEmit` exit 0; `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- Integrity verified: template `8A7667...37D8C`; `web/temp_fe_out.txt` 0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files / 733,449,935 bytes; HEAD `b6e3bcf`; staged 0; no commits.
- Source-tree `@ts-nocheck` count: **0**. Test-tree count: **0**.
- Phase 2G-B transaction safety and cleanup tests continue to pass unchanged.
- No live PostgreSQL integration test was run; error propagation is verified through mocked Prisma.
- Nothing was staged or committed.

### Phase 2G-B - Transaction safety and artifact cleanup

- Implemented the approved Phase 2G-A design for report-generation consistency.
- **Transaction boundary**: `report_files` metadata creation and `report.update(status='GENERATED')` now execute within a single `prisma.$transaction()` in `ReportGeneratorService.generateReportDocx()`. Either both commit or both roll back.
- **Artifact cleanup on validation failure**: When post-generation structural or fidelity validation fails, the staged DOCX file is deleted via `ReportArtifactStore.deleteArtifact()` before returning. If cleanup itself fails, the original validation error is preserved and the cleanup failure is logged as a warning.
- **Removed duplicate status update**: The standalone `prisma.report.update()` in `ReportWorkflowService.doGenerate()` was removed. The generator now returns `status`, `reportVersion`, and `generatedAt` from the transaction result, which the workflow uses directly.
- **Transaction failure behavior**: If the transaction fails, the artifact remains on disk (eligible for reconciliation). No unsafe immediate cleanup is performed since the file might have been committed by another operation in edge cases.
- Files modified:
  - `src/report-generator/report-generator.service.ts` — Added Logger, `$transaction` wrapping metadata+status, cleanup on validation failure, expanded return type.
  - `src/report-generator/report-artifact-store.ts` — Added `deleteArtifact()` method.
  - `src/reports/report-workflow.service.ts` — Removed redundant status update; uses generator's transaction result.
  - `test/report-generator-persistence.spec.ts` — Updated harness with `$transaction` mock and `deleteArtifact` mock. Updated existing test. Added 3 new tests: cleanup-on-failure, cleanup-error-precedence, transaction-failure-orphan.
- Gates (exit codes verified): focused persistence tests 1 suite / 7 tests passed; focused workflow tests 1 suite / 16 tests passed; full backend 35 suites / 422 tests with `jest exit=0`; `tsc --noEmit` exit 0; `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- Integrity verified: template `8A7667...37D8C`; `web/temp_fe_out.txt` 0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files / 733,449,935 bytes; HEAD `b6e3bcf`; staged 0; no commits.
- Source-tree `@ts-nocheck` count: **0**. Test-tree count: **0**.
- No schema migration required. No distributed infrastructure introduced.
- Nothing was staged or committed.

### Phase 2E-I - Remediation of previously undiscovered test pragma

- Discovered during Phase 2E-H read-only audit: `test/docx-template-facade.spec.ts`
  contained a `// @ts-nocheck` directive on line 4 that was not included in the
  original Phase 2E target list. This phase remediates that finding.
- Scope: one file only - `test/docx-template-facade.spec.ts`. Removed the
  vestigial `// @ts-nocheck` directive and added non-null assertions on
  `findTableBySignature` return and `documentElement` accesses where the test
  fixtures guarantee existence but TypeScript's strict null checks require
  explicit narrowing.
- No test assertions, fixture behavior, helper logic, or runtime test code
  changed beyond the pragma removal and non-null assertions.
- Gates (exit codes verified): focused test 1 suite / 6 tests passed; full
  backend 35 suites / 419 tests with `jest exit=0`; `tsc --noEmit` exit 0;
  `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX harness skipped: test-only change with no production code modification.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; HEAD `b6e3bcf`; staged 0; no commits.
- Source-tree `@ts-nocheck` count: **0**. Test-tree count: **0**.
- **ALL @ts-nocheck DIRECTIVES HAVE BEEN REMOVED FROM THE ENTIRE R-MARS
  CODEBASE.** Both source and test trees now compile under strict TypeScript
  checking without any compiler suppression pragmas.
- Nothing was staged or committed. No production files modified.

### Phase 2E-G - Final test pragma removal (test type-safety cleanup)

- Scope: one file only - `test/t71-row-expansion.spec.ts`. Removed the
  vestigial `// @ts-nocheck` directive, added
  `import type { Document, Element } from '@xmldom/xmldom'`, and added an
  explicit type annotation `(a: number)` to the `reduce` accumulator to
  satisfy strict null checking where TypeScript could not infer the
  accumulator type from the nullable array elements.
- No test assertions, fixture behavior, helper logic, or runtime test code
  changed beyond the pragma removal, type import, and accumulator type
  annotation.
- Gates (exit codes verified): focused test 1 suite / 10 tests passed; full
  backend 35 suites / 419 tests with `jest exit=0`; `tsc --noEmit` exit 0;
  `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX harness skipped: test-only change with no production code modification.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; HEAD `b6e3bcf`; staged 0; no commits.
- Remaining test-file `@ts-nocheck` count: **0**. Source-tree count remains **0**.
- **PHASE 2E COMPLETE.** All `@ts-nocheck` directives have been removed from
  both source and test files. The entire R-MARS codebase now compiles under
  strict TypeScript checking without any compiler suppression pragmas.
- Nothing was staged or committed. No production files modified.

### Phase 2E-F - Fifth test pragma removal (test type-safety cleanup)

- Scope: one file only - `test/r017-header-typography.spec.ts`. Removed the
  vestigial `// @ts-nocheck` directive, added
  `import type { Document, Element } from '@xmldom/xmldom'`, and added
  non-null assertions on `findTableBySignature` returns and undefined `f`
  values where the test fixture guarantees existence but TypeScript's strict
  null checks require explicit narrowing. Also removed spurious `id` property
  from device fixtures to match production `S21Device`/`S23Device` types
  which only define `aliasRaw`.
- No test assertions, fixture behavior, helper logic, or runtime test code
  changed beyond the pragma removal, type import, non-null assertions, and
  fixture shape correction.
- Gates (exit codes verified): focused test 1 suite / 9 tests passed; full
  backend 35 suites / 419 tests with `jest exit=0`; `tsc --noEmit` exit 0;
  `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX harness skipped: test-only change with no production code modification.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; HEAD `b6e3bcf`; staged 0; no commits.
- Remaining test-file `@ts-nocheck` count: **1** (`t71-row-expansion`).
  Source-tree count remains **0**.
- Nothing was staged or committed. No production files modified.

### Phase 2E-E - Fourth test pragma removal (test type-safety cleanup)

- Scope: one file only - `test/section-27-evidence.spec.ts`. Removed the
  vestigial `// @ts-nocheck` directive, added
  `import type { Document, Element } from '@xmldom/xmldom'`, and added
  non-null assertions on regex `.match()` results and `zip.file()` calls
  where the test fixture guarantees the values exist but TypeScript's strict
  null checks require explicit narrowing.
- No test assertions, fixture behavior, helper logic, or runtime test code
  changed beyond the pragma removal, type import, and non-null assertions.
- Gates (exit codes verified): focused test 1 suite / 9 tests passed; full
  backend 35 suites / 419 tests with `jest exit=0`; `tsc --noEmit` exit 0;
  `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX harness skipped: test-only change with no production code modification.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; HEAD `b6e3bcf`; staged 0; no commits.
- Remaining test-file `@ts-nocheck` count: **2** (`r017-header-typography`,
  `t71-row-expansion`). Source-tree count remains **0**.
- Nothing was staged or committed. No production files modified.

### Phase 2E-D - Third test pragma removal (test type-safety cleanup)

- Scope: one file only - `test/section-23-header.spec.ts`. Removed the
  vestigial `// @ts-nocheck` directive and added
  `import type { Document, Element } from '@xmldom/xmldom'`. No other
  changes were needed; ts-jest compiled cleanly with just the type import.
- No test assertions, fixture behavior, helper logic, or runtime test code
  changed beyond the pragma removal and type import.
- Gates (exit codes verified): focused test 1 suite / 7 tests passed; full
  backend 35 suites / 419 tests with `jest exit=0`; `tsc --noEmit` exit 0;
  `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX harness skipped: test-only change with no production code modification.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; HEAD `b6e3bcf`; staged 0; no commits.
- Remaining test-file `@ts-nocheck` count: **3** (`r017-header-typography`,
  `section-27-evidence`, `t71-row-expansion`). Source-tree count remains **0**.
- Nothing was staged or committed. No production files modified.

### Phase 2E-C - Second test pragma removal (test type-safety cleanup)

- Scope: one file only - `test/r017-permit-embed.spec.ts`. Removed the
  vestigial `// @ts-nocheck` directive, added
  `import type { Document, Element } from '@xmldom/xmldom'`, and added two
  non-null assertions (`p!` on line 55, `part!` on line 86) where the test
  fixture guarantees the values exist but TypeScript's strict null checks
  require explicit narrowing.
- No test assertions, fixture behavior, helper logic, or runtime test code
  changed beyond the pragma removal, type import, and two non-null assertions.
- Gates (exit codes verified): focused test 1 suite / 5 tests passed; full
  backend 35 suites / 419 tests with `jest exit=0`; `tsc --noEmit` exit 0;
  `nest build` exit 0; `prisma validate` exit 0; `git diff --check` exit 0.
- DOCX harness skipped: test-only change with no production code modification.
- Integrity re-verified: template `8A7667...37D8C`; `web/temp_fe_out.txt`
  0 bytes at `2026-10-12T13:28:59.2926155+07:00`; `generated/` 1700 files /
  733,449,935 bytes; HEAD `b6e3bcf`; staged 0; no commits.
- Remaining test-file `@ts-nocheck` count: **4** (`r017-header-typography`,
  `section-23-header`, `section-27-evidence`, `t71-row-expansion`).
  Source-tree `@ts-nocheck` count remains **0**.
- Nothing was staged or committed. No production files modified.
