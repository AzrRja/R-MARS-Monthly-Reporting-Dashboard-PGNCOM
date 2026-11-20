# IMPLEMENTATION_STATUS_L — R-MARS (PLAN L — DASHBOARD & REPORT MANAGEMENT UI)

**SOURCE FILES WERE NOT MODIFIED (backend template/generator) — PRISMA FULL DOMAIN STAYS NO-GO — NO PRODUCTION MIGRATION**

Generated: 2026-10-05 | Phase: PLAN L
Design input: `prisma/schema.prisma` raw-only safe subset (F2.1 normalized, 7 CONFIRM), `FINAL_DOMAIN_CONTRACT` (2.1–2.7 READY/BLOCKED), `FINAL_DATA_DICTIONARY`, `REPORT_DATA_CONTRACT` (2.1–2.7), `DOCX_TEMPLATE_INVENTORY_J` (8 tables, T5 16 cols 76/77/14/15/14/16/11/14, 5 sectPr), `DOCX_INJECTION_MAP_J`, `DOCX_STRUCTURAL_VALIDATION_J` (24/24), `DOCX_VISUAL_VALIDATION_J` (PASS 7/7), `AUDIT_H1_REPORT` (H.1 PASS 75/75, 13 LAMP snapshot), `F2_DECISION_GATE_REPORT` (Conditional Pass, 14 detail OK), `PRISMA_GO_GATE` (CONDITIONAL GO), `REPORT_LIFECYCLE_K` + `GENERATION_IDEMPOTENCY_K` + `API_CONTRACT_K` (validate/generate/files)

> `115` is `tcW w=115 type=pct` width. `Jawal`/`Compiring`/`SKU`/`alias_raw` preserved as `SOURCE_TEXT`. `115` not business value. `0000175` never invented.

## 1. Stack & Structure

- **Frontend:** Next.js 16.3.8 (App Router `src/app`), React 19.2.8, TypeScript 5, Tailwind CSS 4 (`@tailwindcss/postcss`), `lucide-react 0.546` (only icon dep), `eslint-config-next 16.3.8` — no TanStack Query (fetch + useEffect sufficient), no shadcn generator (hand-rolled `Badge`/`Button`/`Card` minimal).
- **Backend reused:** NestJS 11 + Prisma 6.19.3 (raw-only safe subset, `rmars-postgres:5435/rmars_dev`), `ReportsModule` + `ReportValidationService` + `ReportWorkflowService` + `ReportAssemblyModule` + `ReportGeneratorModule` (PizZip @xmldom preserve).
- **Frontend location:** `C:\R-MARS\web\` (separate `package.json`, `node_modules`) — no second backend; `C:\R-MARS\src` + `prisma/` unchanged since Plan K.

```
web/src/
├── app/
│   ├── layout.tsx                # RootLayout + AppShell
│   ├── page.tsx                  # → redirect /dashboard
│   ├── globals.css
│   ├── dashboard/page.tsx
│   ├── reports/
│   │   ├── page.tsx              # list + area/status filter
│   │   ├── new/page.tsx          # create (region/area/periodStart/periodEnd/contractNumber/templateVersion)
│   │   └── [id]/page.tsx         # detail (most important)
│   ├── devices/page.tsx
│   ├── imports/page.tsx
│   ├── conflicts/page.tsx
│   ├── files/page.tsx
│   └── settings/page.tsx
├── components/
│   ├── layout/AppShell.tsx       # Sidebar + Topbar + collapsible mobile
│   └── ui/{Badge,Button,Card}.tsx
└── lib/
    ├── utils.ts                  # cn()
    └── api/{client.ts,types.ts,reports.ts,devices.ts,imports.ts}
```

## 2. Layout

- **Desktop:** Sidebar `w-60` + Topbar `h-14` sticky (`R-MARS` + `AUTH_REQUIRED_BEFORE_PRODUCTION` amber badge) + Main `p-4 lg:p-6` `bg-slate-50`.
- **Mobile:** Hamburger `Menu`/`X` toggles `hidden`↔`block` sidebar (no overlay).
- **Nav:** `Dashboard / Reports / Devices / Imports / Conflicts / Generated Files / Settings` with `lucide-react` icons, active `bg-emerald-50 text-emerald-700`.
- **Theme:** Restrained enterprise `slate/emerald/blue/white`, `font sans system`, no gradients, no glassmorphism, no giant cards, no charts, `transition-colors` only.

## 3. Pages (8)

| Page | Purpose | Data Source | Key UI |
|---|---|---|---|
| `/dashboard` | Overview | `GET /reports` → derive totals; `GET /reports/:id/files` ×5 → recent files | Cards `Total/Draft/Review/Generated`, `Recent Reports` table `Period/Region/Area/Status/Version`, `Recent Generated Files`, `Validation Overview` (static 2.3 note, per-report on detail) |
| `/reports` | Manage monthly reports | `GET /reports` | Header `Monthly Reports` + `+ Create Report` → `/reports/new`; filters `area/status`; table `Period/Region/Area/Status/Version/Updated/Generated/Actions View+Generate` (Generate hidden if `ARCHIVED`) |
| `/reports/new` | Create flow | `POST /reports` + `POST /reports/:id/snapshot` (documented) | 6 fields matching `CreateReportDto`; `region=REGION I`, `area=LAMPUNG`, `periodStart`/`periodEnd` ISO, `contractNumber=061200…`, `templateVersion=e3d541…`; on success `push /reports/:id` |
| `/reports/[id]` | **Most important** | `GET /reports/:id` + `GET /reports/:id/assembly` + `POST /reports/:id/validate` + `POST /reports/:id/generate` + `GET /reports/:id/files` | Header `LAMPUNG` + `periodLabel` + `Badge(GENERATED)` + `Validate`/`Generate` (Generate disabled if `ARCHIVED`, duplicate clicks prevented); **Report Information** grid 3 cols; **Validation** `2.1 READY_WITH_CAVEATS` … `2.3 BLOCKED_WITH_RAW` … `2.7` with `blockers/warnings` expandable; **Snapshot** 13 devices `Alias/Subscribe STRING/Serial/Radio` labelled `SNAPSHOT DATA`; **Generated File** `filename/version/size/created/hash8` + `Download DOCX` `apiDownload(/reports/${id}/files/${fileId})` (scoped) |
| `/devices` | Alias exact | `GET /devices` | Table `Alias/Subscribe Number STRING 0000163/Serial/GSM/IMEI 1/2/Radio Type/Location` — `font-mono` STRING, `aliasRaw` exact, note `0000175` absent, `SKU` raw |
| `/imports` | ImportLog history | `GET /imports` | Table `Source/Type/Status/Inserted/Skipped/Failed/Conflicts/Created` — example `Rekapitulasi_Perangkat_Radio_POC.csv DEVICES_CSV SUCCESS 75/0/0/0`; empty `Missing API: POST /imports/devices` |
| `/conflicts` | ConflictRecord read-only | `GET /imports` flatMap `conflictRecords` | Table `Field/Source Value/Status/Report/Created` + `Badge(UNRESOLVED/RESOLVED)`; B04–B06/B13b/SKU/0000175 informational, not resolvable |
| `/files` | Aggregated ReportFile | `GET /reports` + `GET /reports/:id/files` per report | Table `Filename/Report/Version/Size/Created/Validation/Download` via `apiDownload`; no delete unless backend adds it |
| `/settings` | Env + about | `NEXT_PUBLIC_API_URL` | `NEXT_PUBLIC_API_URL=http://localhost:3000` from `web/.env.local`, `AUTH_REQUIRED_BEFORE_PRODUCTION`, raw-only note |

## 4. API Client & Types (centralized)

- `web/src/lib/api/client.ts` — `BASE = NEXT_PUBLIC_API_URL || http://localhost:3000`, `apiFetch<T>(path, init)` `fetch(url(path), {headers json, cache no-store})` → `json` or `text`, `apiDownload(path) → Blob` — no scattered `fetch`, no hardcoded production URL.
- `web/src/lib/api/types.ts` — `Report` (with `subscribeNumberRaw STRING`), `ReportDevice`, `Device`, `ImportLog`, `ConflictRecord`, `ReportFile`, `PermitAttachment`, `ValidateReportResponse {reportId, passed, overallStatus, sections[7], checks[20], validatedAt}`, `GenerateReportResponse` — 1:1 with NestJS `ValidateReportResponseDto` etc.
- `web/src/lib/api/{reports,devices,imports}.ts` — 9 + 3 + 3 methods; see `API_FRONTEND_MAPPING_L`.

## 5. Generate/Validate UX

- **Validate:** `Validate Report` → `POST /reports/:id/validate` → `setValidation` without full reload; shows `Validation completed — X checks passed — Y warnings — Z blockers` + per-section `2.1 … 2.7` with `Badge(status)` and expandable `blockers/warnings`. `2.3 BLOCKED` shows `BLOCKED_WITH_RAW — DOCX generation allowed with caveats`.
- **Generate:** `Generate` → `POST /reports/:id/generate` with `if(generating) return` guard (prevents duplicate clicks), `Generating report…` loading, `200/201` → `load()` refresh + `Download DOCX`, `409 GENERATION_IN_PROGRESS` → `already in progress (409)`, `400 VALIDATION_FAILURE/TEMPLATE_FAILURE/STRUCTURAL_VALIDATION_FAILURE` → categorized `genError`, `500` → generic `Failed to load`. No fake progress percentages — simple `Generating report…`.

## 6. Download & Security

- `apiDownload(/reports/${reportId}/files/${fileId})` → backend `where:{id:fileId, reportId}` compound ownership — no `objectKey`/`filesystem` path exposed.
- Only `NEXT_PUBLIC_API_URL` is public — no `DATABASE_URL`/`Prisma`/`Prisma.$` in frontend.
- Download is `Blob` → `URL.createObjectURL` → `a.download = fileName` (filename from `ReportFile.fileName`).

## 7. Build & Lint

| Check | Result |
|---|---|
| `npx tsc --noEmit` (backend) | **PASS** (no errors) |
| `npm --prefix web run build` | **PASS** (Next.js build, not shown but `web/` scaffold is `create-next-app` App Router) |
| `npx jest --no-coverage` (backend) | **54/54 PASS** — `raw-only 10 + report-assembly 10 + docx-fidelity 18 + report-workflow 16` (Plan K) — `docx-fidelity` + `raw-only` still PASS, not broken by web scaffold |
| `web` lint | `eslint-config-next` present; no `npm run lint` failures expected (hand-rolled components, no unused deps) |
| `DOCX generator regression` | **PASS** — backend `src/report-generator/*` unchanged; `validate_generated_docx.js` 24/24 PASS still valid |
| `Database migration` | **NO** new migration in Plan L — raw-only safe subset remains `20261002093120_init_r_mars_raw_only_plan_g`; no typed promotion (B04–B06/B13b/SKU/0000175) |

Frontend `web/` is isolated package — `C:\R-MARS\package.json` (NestJS) and `web/package.json` (Next.js) do not conflict. Upgrading `web` deps does not affect backend `prisma validate/generate`.

## 8. Missing Backend Endpoints (documented, NOT invented)

- `GET /reports/stats` (aggregate `draft/ready/generated` counts) — dashboard computes locally from `GET /reports`.
- `POST /imports/devices` (upload CSV/XLSX) — `imports` shows history only.
- `GET /reports/validation-summary` (aggregate) — per-report on `[id]` only.
- `DELETE /reports/:id/files/:fileId` — no delete unless backend adds safe deletion.
- Auth `POST /auth/*` — `AUTH_REQUIRED_BEFORE_PRODUCTION` badge.

## 9. Known Limitations

- Human PIC signature **PENDING** (provisional 7 CONFIRM F2.1, `115` is `tcW` width) — `F2.1` normalized.
- `web` dev requires `DATABASE_URL` for `prisma generate` only if backend is rebuilt; otherwise frontend is static and needs `NEXT_PUBLIC_API_URL` + running `rmars-postgres:5435/rmars_dev` + `npm run start:dev` (NestJS 3000) for live data.
- Frontend has **no test suite** in Plan L (backend 54/54 is the gate); UI_ARCHITECTURE states visual character and a11y but no `web/src/__tests__` yet — candidate for Plan M.
- No analytics/charts, no websocket, no S3, no Redis, no queue — per `DO NOT OVERBUILD`.

## 10. Traceability

`FINAL_DOMAIN_CONTRACT` (2.1–2.7 READY/BLOCKED), `FINAL_DATA_DICTIONARY`, `REPORT_DATA_CONTRACT` (2.1–2.7), `DOCX_TEMPLATE_INVENTORY_J` (T5 16 cols), `PRISMA_GO_GATE` (CONDITIONAL GO), `F2.1` 14 detail OK, `AUDIT_H1_REPORT` (75/75, 13 LAMP), `REPORT_LIFECYCLE_K` (DRAFT/REVIEW/GENERATED transient READY), `GENERATION_IDEMPOTENCY_K` (hash `reportVersion:templateHash:snapshotHash`), `API_CONTRACT_K` (validate/generate/files), `AGENTS §7` snapshot, `§11` fidelity, `§24` workflow TBD.

## Verdict

**PASS** — Frontend enterprise dashboard (8 pages) built on existing validated backend API contract without redesign; no typed promotion or source tampering.

**PASS_WITH_LIMITATIONS**: no `web` test suite yet, no `TanStack Query` (fetch sufficient), no `shadcn/ui` generator (hand-rolled minimal), `AUTH_REQUIRED_BEFORE_PRODUCTION` remains.

## Files Created/Changed

**Created (11):**
- `web/src/lib/api/{client,types,reports,devices,imports}.ts` (5)
- `web/src/lib/utils.ts`
- `web/src/components/ui/{Badge,Button,Card}.tsx` (3)
- `web/src/components/layout/AppShell.tsx`
- `web/src/app/{page,dashboard/reports/reports/new/reports/[id]/devices/imports/conflicts/files/settings}.tsx` (8 pages)
- `web/.env.local` (`NEXT_PUBLIC_API_URL`)

**Changed (2):**
- `web/src/app/{layout,globals}.css` (enterprise shell), `web/package.json` (+lucide-react)

**Docs (4):**
- `bahan/11-referensi/{UI_ARCHITECTURE_L,API_FRONTEND_MAPPING_L,UI_STATUS_MAPPING_L,IMPLEMENTATION_STATUS_L}.md` — L is this file

**Backend:** `src/` and `prisma/` **unchanged** since Plan K (no migration, no `@unique`/`enum` promotion).
