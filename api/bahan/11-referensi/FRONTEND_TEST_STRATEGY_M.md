# FRONTEND_TEST_STRATEGY_M — R-MARS (PLAN M)

**SOURCE FILES WERE NOT MODIFIED (backend)**

Generated: 2026-10-05 | Phase: PLAN M.3 (Test Setup)

## 1. Stack Choice

| Option | Decision | Reason |
|---|---|---|
| `Vitest + React Testing Library` | **Chosen for `web/`** | Next.js 16 App Router + Vite-native Vitest matches Next's `__dirname` ESM handling; no existing Jest in `web/` |
| `Jest (root)` | Kept for `C:\R-MARS` backend (`test/raw-only.spec.ts` etc.) | Root `package.json` already `jest 29.7.0` + `ts-jest` — do not add both in `web/` |
| `web/` | **Vitest** `5.0.3` + `@testing-library/react 16.3.3` + `jest-dom 7.0.1` + `user-event 14.6.7` + `jsdom 29.1.1` + `vite 8.3.2` | Minimal, per PLAN M "Do not add both" — `web` uses Vitest, root stays Jest |

## 2. Config

- `web/vitest.config.mjs` — ESM `import.meta.dirname` (not `__dirname`), alias `@ → ./src`, `environment jsdom`, `setupFiles ./src/test/setup.ts`, `globals:true`, `css:true`
- `web/src/test/setup.ts` — `import "@testing-library/jest-dom"`
- `web/tsconfig.json` — `types: ["vitest/globals","@testing-library/jest-dom","node"]` so `toBeInTheDocument` types resolve
- `web/package.json` `scripts.test: "vitest run"` / `test:watch: "vitest"` — no `test --runInBand`; `vitest` is per-package
- `web/src/types/lucide-react.d.ts` — `declare module "lucide-react"` for `tsc`

## 3. Structure

```
web/src/
├── test/setup.ts
├── test/critical-ui.test.tsx   # Dashboard, Reports, ReportDetail, Devices, Imports, shared checks
├── lib/api/client.test.ts      # apiFetch / apiDownload method+URL+error
└── components/ui/Badge.test.tsx
web/vitest.config.mjs
```

`web/test/` was avoided (shadowing root `test/`); flat `src/test/` + `src/lib/api/client.test.ts` + `src/components/ui/Badge.test.tsx` is used instead.

## 4. Mock Strategy

- `vi.mock("next/navigation", () => ({ useParams: () => ({id:"r1"}), useRouter, usePathname }))`
- `vi.mock("next/link", () => ({ default: ({children,href}) => <a href={href}>{children}</a> }))` — avoids `Not implemented: navigation to another Document` in jsdom
- `global.fetch = vi.fn()` per test; `mockFetchOnce` / `mockFetchSequence` (longest `urlContains` first) to simulate `GET /reports`, `POST /reports/:id/validate`, `POST /reports/:id/generate`, `GET /reports/:id/files/:fileId`

## 5. Coverage Target (per PLAN M §§4–7)

- API client: method + URL + reportId + fileId + error handling
- Dashboard: loading → data, empty `Belum ada`, error alert
- Reports: loading/empty/error, filters, `LAMPUNG` badge
- ReportDetail: metadata, sections `2.1–2.7`, `BLOCKED_WITH_RAW` not `PASS`, Generate button + duplicate prevention + 409, download `reportId+fileId`
- Devices: `0000163` leading zero, `0000175` absent
- Imports/Conflicts/Files: empty + data states
- Badge mapping: `BLOCKED` red not emerald, `READY_WITH_CAVEATS` amber etc.
- API contract: `ValidateReportResponse` shape via mock matching backend `reportId/passed/overallStatus/sections/checks/validatedAt`
- Smoke flow: `Validate → Display → Generate → File → Download` with `2.3 = BLOCKED_WITH_RAW` allowed

## 6. Not Adding

- No Playwright/Cypress (no E2E infra in this repo)
- No MSW (simple `global.fetch` mock sufficient for Plan M)
- No `TanStack Query` tests (not installed)

## Traceability

`FINAL_DOMAIN_CONTRACT` (2.1–2.7 READY/BLOCKED), `REPORT_DATA_CONTRACT` (2.1–2.7), `FINAL_DATA_DICTIONARY`, `AUDIT_H1_REPORT` (H.1 PASS), `F2.1` 14 detail OK.
