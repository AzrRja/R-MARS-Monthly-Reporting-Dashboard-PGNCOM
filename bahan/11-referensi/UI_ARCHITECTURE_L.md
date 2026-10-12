# UI_ARCHITECTURE_L — R-MARS (PLAN L)

**SOURCE FILES WERE NOT MODIFIED (backend) — FRONTEND ONLY**

Generated: 2026-10-05 | Phase: PLAN L
Input: `web/` scaffold (Next.js 16.3.8, React 19.2.8, Tailwind 4, `lucide-react 0.546`, TypeScript 5, ESLint 9), backend validated `prisma/schema.prisma` raw-only safe subset, `FINAL_DOMAIN_CONTRACT` (2.1–2.7), `REPORT_DATA_CONTRACT` (2.1–2.7), `AUDIT_H1_REPORT` (H.1 PASS)

## 1. Stack

- **Next.js 16.3.8** `src/app` App Router, TypeScript `strict`, `paths @/* → ./src/*`
- **React 19.2.8** / `react-dom 19.2.8`
- **Tailwind CSS 4** via `@tailwindcss/postcss`, `postcss.config.mjs`, `globals.css` (`@import "tailwindcss"`)
- **Lucide React 0.546** for icons (no extra chart/auth/websocket deps)
- No TanStack Query (not installed; `fetch` + `useEffect` sufficient for Plan L per "if already installed/useful")
- No shadcn/ui generator (hand-rolled `Button`/`Badge`/`Card` — minimal, restrained, avoids giant deps)
- Backend: NestJS 11 + Prisma 6.19.3 (unchanged)

## 2. Structure

```
C:\R-MARS\
├── web/                          # Next.js frontend (separate package.json)
│   ├── .env.local                # NEXT_PUBLIC_API_URL=http://localhost:3000
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx        # RootLayout + AppShell
│   │   │   ├── page.tsx          # → redirect /dashboard
│   │   │   ├── globals.css       # @import tailwindcss
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── reports/
│   │   │   │   ├── page.tsx      # list + filters
│   │   │   │   ├── new/page.tsx  # create
│   │   │   │   └── [id]/page.tsx # detail (most important)
│   │   │   ├── devices/page.tsx
│   │   │   ├── imports/page.tsx
│   │   │   ├── conflicts/page.tsx
│   │   │   ├── files/page.tsx
│   │   │   └── settings/page.tsx
│   │   ├── components/
│   │   │   ├── layout/AppShell.tsx   # Sidebar + Topbar + collapse (desktop + mobile)
│   │   │   └── ui/{Badge,Button,Card}.tsx
│   │   └── lib/
│   │       ├── utils.ts          # cn()
│   │       └── api/{client.ts, types.ts, reports.ts, devices.ts, imports.ts}
│   └── package.json / tsconfig.json / next.config.ts
├── src/                          # Backend NestJS (unchanged, validated)
├── prisma/schema.prisma          # raw-only safe subset (no typed promotion)
└── bahan/11-referensi/           # Forensic + contracts (F2.1 normalized, 7 CONFIRM F2.1)
```

No second backend created; `web/` is isolated (own `node_modules`). Backend `C:\R-MARS\src` and `prisma/` unchanged since Plan K.

## 3. Layout

**Desktop:** Sidebar `w-60` fixed, Topbar `h-14` sticky (`R-MARS` + `AUTH_REQUIRED_BEFORE_PRODUCTION` badge), Main `flex-1 p-4 lg:p-6` — `bg-slate-50` shell.
**Mobile/tablet:** Hamburger `Menu`/`X` toggles `hidden`→`block` sidebar (no overlay, no second architecture).
**Navigation:** `Dashboard / Reports / Devices / Imports / Conflicts / Generated Files / Settings` — `lucide-react` icons with labels, active state `bg-emerald-50 text-emerald-700`, footer `Region I • Lampung — Raw-only`.

**Theme:** Restrained enterprise: `slate`/`emerald`/`blue`/`white`, no gradients, no glassmorphism, no giant cards, no unnecessary charts, minimal animation (only `transition-colors` on buttons).

## 4. Data Flow

```
Browser (web) ──fetch──▶ NestJS (localhost:3000)
  lib/api/client.ts: BASE = NEXT_PUBLIC_API_URL || http://localhost:3000
  apiFetch<T>(path) → fetch(url(path), {headers: json, cache: no-store}) → json
  reportsApi.list()/get()/create()/validate()/generate()/files()/download()
  devicesApi.list(), importsApi.list(), filesApi.listByReport()
         ↓
  page.tsx: useEffect → apiFetch → useState → render
  Loading: "Loading …"  Error: role=alert  Empty: "Belum ada …"  Success: table/cards
```

No mock numbers if API can provide real data — dashboard uses `reportsApi.list()` for totals and `reportsApi.files(id)` for recent files (5 latest).

## 5. Security

- Only `NEXT_PUBLIC_API_URL` is public. No `DATABASE_URL`, `Prisma`, `objectKey` hardcode.
- Download is `GET /reports/:id/files/:fileId` → `apiDownload` (scoped `reportId + fileId`, backend `where:{id:fileId, reportId}` prevents traversal).
- No secrets stored in frontend; `.env.local` is dev only.
- `AUTH_REQUIRED_BEFORE_PRODUCTION` badge in Topbar; no fake auth built.

## 6. Responsiveness

Tables are `overflow-x-auto` (horizontal scroll on mobile) — info density preserved, not marketing-style stacking. Mobile cards are not introduced unless Plan M.

## 7. Traceability

`FINAL_DOMAIN_CONTRACT` (2.1–2.7 READY/BLOCKED), `FINAL_DATA_DICTIONARY`, `REPORT_DATA_CONTRACT` (2.1–2.7), `DOCX_TEMPLATE_INVENTORY_J` (T5 16 cols), `PRISMA_GO_GATE` (CONDITIONAL GO), `F2.1` 14 detail OK, `AUDIT_H1_REPORT` (75/75), `AGENTS §7` snapshot, `§11` fidelity, `§24` workflow TBD.
