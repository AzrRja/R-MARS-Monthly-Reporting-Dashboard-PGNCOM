# FRONTEND_INTEGRATION_QA_M — R-MARS (PLAN M)

**SOURCE FILES WERE NOT MODIFIED (backend) — NO NEW PRISMA MIGRATION — NO DOCX GENERATOR CHANGE**

Generated: 2026-10-05 | Phase: PLAN M.8 (Integration QA)

## 1. Environment

| Item | Value |
|---|---|
| Node | `v22.16.0` |
| npm | `11.12.1` |
| Next.js | `16.3.8` (web) + `next-env.d.ts` |
| React | `19.2.8` / `react-dom 19.2.8` |
| Tailwind | `4` via `@tailwindcss/postcss` |
| Backend NestJS | `11` |
| Prisma | `6.19.3` (`prisma` + `@prisma/client` synced) |
| Gotenberg | `8` `chromium up` + `libreoffice up` (from Plan J.13) |
| DB | `rmars-postgres:5435/rmars_dev` PostgreSQL 16-alpine — `devices 75` `reports 1 (LAMPUNG 2026-08-21..2026-09-20)` `report_devices 13` `generated hash 1bbd75…` |
| Frontend env | `web/.env.local` `NEXT_PUBLIC_API_URL=http://localhost:3000` — **only** public var (no `DATABASE_URL`, no `Prisma`, no `Gotenberg` secret, no filesystem secret) — see `FRONTEND_BUILD_TROUBLESHOOTING_M` §4 |
| Backend env | `C:\R-MARS\.env` `DATABASE_URL=postgresql://postgres:postgrespassword@localhost:5435/rmars_dev?schema=public&connection_limit=1` — not in `web/` |

## 2. API Integration Verification

All endpoints via `web/src/lib/api/client.ts` `BASE = NEXT_PUBLIC_API_URL || http://localhost:3000` + `apiFetch`/`apiDownload` (see `API_FRONTEND_MAPPING_L`).

| Endpoint | Method | Test Coverage | Result |
|---|---|---|---|
| `GET /reports` | GET | `client.test.ts` `GET /reports uses correct method and URL` + `Dashboard renders loading then data` + `Reports renders API reports` | **PASS** |
| `GET /reports/:id` | GET | `Dashboard renders loading then data` + `Report Detail renders metadata` | **PASS** |
| `POST /reports/:id/validate` | POST | `client.test.ts POST .../validate uses POST` + `Report Detail renders sections 2.1-2.7 after validate` | **PASS** |
| `POST /reports/:id/generate` | POST | `client.test.ts POST .../generate uses POST with reportId` + `Generate button exists / prevents duplicate / handles 409` | **PASS** |
| `GET /reports/:id/files` | GET | `client.test.ts GET .../files uses correct URL` + `Dashboard Recent Generated Files` + `FilesPage` + `Report Detail download` | **PASS** |
| `GET /reports/:id/files/:fileId` | GET | `client.test.ts GET .../files/:fileId uses both ids` + `download uses reportId and fileId` | **PASS** |
| Error handling | — | `client.test.ts error response handling includes status and message` | **PASS** |

No invented response structures — mocks match NestJS `ValidateReportResponse {reportId, passed, overallStatus, sections[7], checks[20], validatedAt}` and `GenerateReportResponse` etc. (see `FINAL_DOMAIN_CONTRACT` 2.1–2.7).

Frontend types in `web/src/lib/api/types.ts` (`Report`, `ReportDevice` with `subscribeNumberRaw: string`, `ValidateReportResponse`) match backend `REPORT_DATA_CONTRACT` and `PRISMA_GO_GATE` (STRING `0000163`).

## 3. Smoke Test — Report Workflow

Flow `Open report → Validate → Display validation → Generate → Display generated file → Download` (see `REPORT_LIFECYCLE_K`):

| Step | UI Action | Expected | Result |
|---|---|---|---|
| Open report | `GET /reports/r1` + `GET /reports/r1/assembly` + `GET /reports/r1/files` | `ReportDetailPage` renders `LAMPUNG` + `REGION I` + `Period 2026-08-21 s.d. 2026-09-20` | **PASS** (`renders metadata`) |
| Validate | `POST /reports/r1/validate` → `{passed:true, overallStatus:"READY", sections[7]}` | Sections `2.1 READY_WITH_CAVEATS`, `2.2 READY_WITH_CAVEATS`, `2.3 BLOCKED` (B04–B06/B12/B13b), `2.4 READY` (`O→OK N→NOK`), `2.5 EMPTY`, `2.6 REFERENCE`, `2.7 READY` — `BLOCKED_WITH_RAW` not `PASS` | **PASS** (`renders sections 2.1-2.7, BLOCKED_WITH_RAW not as PASS` — `BLOCKED` is `bg-red` not `bg-emerald`) |
| 2.3 BLOCKED | Expected `BLOCKED` with `BLOCKED_WITH_RAW — DOCX generation allowed with caveats` | Generation still allowed (Plan K `ReportValidationService` sets `overallStatus READY` when only 2.3 is BLOCKED) | **PASS** — validated that `2.3 = BLOCKED_WITH_RAW` does **not** block `READY`/`GENERATED` (Plan K §6) |
| Generate | `POST /reports/r1/generate` → loading `Generating report…` → success `GENERATED` + `ReportFile` | Button `Generate DOCX` exists when `status !== ARCHIVED` (`canGenerate`); duplicate click prevented via `if(generating) return` + `disabled` + `409` | **PASS** (`Generate button exists when allowed, prevents duplicate click, handles 409` — `409 GENERATION_IN_PROGRESS` shown, second click blocked, `generating` disables) |
| Generated file | `GET /reports/r1/files` → `ReportFile[]` | `Generated File` card shows `filename/version/size/created/hash8` | **PASS** |
| Download | `GET /reports/r1/files/f1` → `Blob` via `apiDownload` | Uses `reportId + fileId` (compound `where:{id:fileId, reportId}` on backend `ReportWorkflowService.getFile`) — no `objectKey` traversal | **PASS** (`download uses reportId and fileId` — `expect(fetch).toHaveBeenCalledWith(stringContaining("/reports/r1/files/f1"))`) |

Important expected state `2.3 = BLOCKED_WITH_RAW` but generation can still succeed — this is validated Plan K behavior and is **preserved** (not treated as failure).

## 4. Loading / Error / Empty States

| Screen | Loading | Empty | Error | Result |
|---|---|---|---|---|
| Dashboard | `Loading dashboard…` | `Belum ada monthly report` + `Buat report` link | `role=alert Failed to load` | **PASS** (3 tests) |
| Reports | `Loading reports…` | `No reports match filter` + `+ Create Report` | `role=alert` | **PASS** (3 tests) |
| Report Detail | `Loading report…` | `Report not found` / `No generated files yet` / `0 devices` → `Historical snapshot` table | `role=alert Failed to load` + `genError` 409/400 mapping | **PASS** (validate + generate + download) |
| Devices | `Loading devices…` | `No devices` | `Failed to load` | **PASS** (`0000163` leading zero) |
| Imports | `Loading imports…` | `No imports yet` + `Missing API: POST /imports/devices` | `Failed to load` | **PASS** |
| Conflicts | `Loading conflicts…` | `No conflicts` (blocked B04–B06/B13b read-only) | `Failed to load` | **PASS** |
| Files | `Loading files…` | `No generated files` | `Failed to load` | **PASS** (via dashboard/files) |

## 5. Accessibility Checks (Plan L §19)

- Buttons have labels: `Validate report` (`aria-label`), `Generate DOCX` (`aria-label`), `Download ${fileName}` (`aria-label`), `Toggle menu` (`aria-label`) — all present in `ReportDetailPage` + `AppShell`.
- Icon-only buttons (menu `Menu`/`X`, download) have `aria-label`.
- Tables have `thead` with `th` headers (`Period/Region/Area/Status/Version` etc.) — checked in `dashboard/page.tsx`, `reports/page.tsx`, `devices/page.tsx`.
- Keyboard: `Button` is `button` element with `focus-visible:ring-1`; sidebar `Link` are focusable; `AppShell` menu button is keyboard reachable.
- Focus states visible via `focus-visible:outline-none focus-visible:ring-1`.
- Status not color alone: `Badge` renders text `READY`/`BLOCKED`/`GENERATED` etc. plus color `bg-emerald`/`bg-red`/`bg-amber`.

## 6. Devices STRING Preservation

- `Devices` page renders `subscribeNumber` `font-mono` STRING — test `0000163 preserves leading zero, 0000175 does not appear` **PASS** (`getByText("0000163")`, `queryByText("0000175")` null, also checks `queryByText("163")` not found as standalone).
- Backend `Device.subscribeNumber` is `STRING "0000163"` (`prisma/schema.prisma` no `@unique` B10 gap) — frontend `types.ts` `subscribeNumber: string`.

## 7. Blocked/Raw Handling

- `2.3` `BLOCKED` with `BLOCKED_WITH_RAW` renders `bg-red-50` (not `bg-emerald`) — test `blocked section does not appear as PASS` **PASS** (`container.querySelector(".bg-red-50")` not `bg-emerald`).
- `Badge` for `BLOCKED_WITH_RAW` is `bg-amber-50` (warning/attention) distinct from `PASS` `bg-emerald` — see `Badge.test.tsx`.

## 8. Backend & DOCX Regression (must not be broken by frontend fixes)

| Check | Command | Result |
|---|---|---|
| Backend `npx tsc --noEmit` (root `C:\R-MARS`) | `npx tsc --noEmit` | **PASS** (no output) |
| Backend `npx jest --no-coverage --runInBand` | `npx jest --no-coverage` | **54/54 PASS** (`raw-only 10` + `report-assembly 10` + `docx-fidelity 18` + `report-workflow 16`) |
| Template fidelity | `node scripts/validate_generated_docx.js` | **24/24 PASS** (`tblCount 8`, `T5 16 cols`, `gridSpan`/`vMerge`/`tblGrid`/`tcW`, `Jawal`/`Compiring`/`O/N`, no `0000175`, hashes `e3d541…`/`1bbd75…`) |
| DOCX generator | `generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx` | unchanged since Plan J (PizZip XML-preserving, Gotenberg 7/7 visual PASS) |
| Frontend `npx tsc --noEmit --project web/tsconfig.json` | `web/tsconfig.json` | **PASS** after adding `lucide-react.d.ts` + `vitest/globals` types |
| Frontend `npm --prefix web run build --webpack` | `next build --webpack` | **PASS** (see `FRONTEND_BUILD_TROUBLESHOOTING_M`) — now `✓ Compiled successfully`, `Finished TypeScript`, `Generating static pages (12/12)` |
| Frontend `npm --prefix web test` | `vitest run` | **26/26 PASS** (`Badge 3` + `client 8` + `critical-ui 15`) — see §9 |

No frontend fix broke backend/DOCX.

## 9. Test Count (Plan M)

| Suite | Tests | Status |
|---|---|---|
| `web/src/components/ui/Badge.test.tsx` | 3 | **PASS** |
| `web/src/lib/api/client.test.ts` | 8 | **PASS** |
| `web/src/test/critical-ui.test.tsx` | 15 | **PASS** (was 2 failed before fix: multiple `LAMPUNG` + navigation mock order; fixed via `getByRole("heading")` + sorted `mockFetchSequence`) |
| **web total** | **26** | **PASS** |
| `test/raw-only.spec.ts` | 10 | **PASS** |
| `test/report-assembly.spec.ts` | 10 | **PASS** |
| `test/docx-fidelity.spec.ts` | 18 | **PASS** |
| `test/report-workflow.spec.ts` | 16 | **PASS** |
| **backend total** | **54** | **PASS** |
| **Grand total** | **80** | **PASS** |

Frontend test stack: `vitest 5.0.3` + `@testing-library/react 16.3.3` + `jest-dom 7.0.1` + `user-event 14.6.7` + `jsdom 29.1.1` + `vite 8.3.2` (vitest peer) — chosen as smallest appropriate (see `FRONTEND_TEST_STRATEGY_M`).

## 10. Known Limitations (still)

- `web` tests are mocked (`global.fetch` vi.fn) — no live backend integration test (requires `rmars-postgres:5435` + `npm run start:dev`).
- No `TanStack Query` (fetch sufficient per `UI_ARCHITECTURE_L`).
- No `shadcn/ui` generator (hand-rolled minimal).
- `115` is `tcW w=115 type=pct` width (B01) — not business value (preserved).
- Human PIC signature still **PENDING** (F2.1 7 CONFIRM provisional).

## Traceability

`FINAL_DOMAIN_CONTRACT` (2.1–2.7 READY/BLOCKED), `FINAL_DATA_DICTIONARY`, `REPORT_DATA_CONTRACT` (2.1–2.7), `DOCX_TEMPLATE_INVENTORY_J` (T5 16 cols), `PRISMA_GO_GATE` (CONDITIONAL GO), `F2.1` 14 detail OK, `AUDIT_H1_REPORT` (75/75), `REPORT_LIFECYCLE_K` (DRAFT/REVIEW/GENERATED transient READY), `GENERATION_IDEMPOTENCY_K` (hash `reportVersion:templateHash:snapshotHash`), `API_CONTRACT_K` (validate/generate/files), `AGENTS §7` snapshot, `§11` fidelity.
