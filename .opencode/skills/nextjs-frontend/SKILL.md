---
name: nextjs-frontend
description: Use when editing the R-MARS web client (Next.js 16 App Router in web/) — pages, components, API calls, forms, loading/error/empty states, Tailwind v4 tokens, accessibility, or Vitest tests.
---

# Next.js Frontend (R-MARS `web/`)

## Stack (verified)

Next.js 16.3 (App Router, `output: "standalone"`), React 19, Tailwind v4
CSS-first tokens, lucide-react, Vitest 5 + Testing Library + jsdom.
No state library, no data-fetching library, no component library (shadcn is
*not* installed — `components/ui/*` are hand-written).

## Structure

```
web/src/app/          routes (all pages are client components today)
web/src/components/   layout/, report/, ui/
web/src/lib/api/      client.ts, types.ts, reports.ts, devices.ts, imports.ts,
                      section-data.ts, auth.ts
web/src/lib/report/   duration.ts, section-config.ts
web/src/types/        shared UI types
web/src/test/         Vitest specs (co-located component tests also exist)
```

Adding a route means adding `web/src/app/<segment>/page.tsx`. `/reports/[id]` is
the detail screen and the largest page (~12.6 KB) — prefer extracting
components there rather than growing it.

## Server vs Client Components

- Every current page starts with `"use client"`. That is the existing pattern,
  not a mandate.
- New code: keep server components by default; add `"use client"` only when the
  component needs state, effects, event handlers, or browser APIs.
- Never put secrets, `process.env` server values, or direct DB/storage access in
  client code. The browser talks to the API only.

## API client conventions

- Use `apiFetch<T>` / `apiDownload` from `web/src/lib/api/client.ts`.
  Base URL: `NEXT_PUBLIC_API_URL` or `http://localhost:3100`; `credentials:
  "include"` (JWT cookie); `cache: "no-store"`.
- Errors are `ApiError` with `status` and optional `retryAfter`. Rate limit
  (429) already gets a human-readable Indonesian message — do not re-format it.
- Group endpoints per domain in `lib/api/<domain>.ts` and keep response types in
  `lib/api/types.ts`. Do not fetch inline from components when an existing
  module covers the endpoint.
- The API returns Indonesian `message` strings; display them rather than
  inventing new copy.

## Forms

- Controlled React state today (no React Hook Form/Zod installed — do not add
  them without approval).
- Validate shape close to inputs (numbers, HH:MM:SS via
  `lib/report/duration.ts`), and rely on the server for authoritative rules.
- Preserve existing Indonesian labels and hints verbatim when refactoring
  (e.g. "Jadwal Rencana Periode Berikutnya", "GSM 80% dari Maximum Quota (GB)").
- Disable submit while in flight; surface `ApiError.message`; keep existing
  success/error placement.

## Loading, empty, and error states

Reusable primitives already exist: `components/ui/Skeleton.tsx`,
`EmptyState.tsx`, `ErrorAlert.tsx`, `StatusNotice.tsx`, `Pill.tsx`,
`PageHeader.tsx`, `Card.tsx`, `Button.tsx`, `Badge.tsx`.

Use them instead of ad-hoc markup. Do not add a new spinner/alert component
unless the existing one genuinely cannot express the state.

## Design tokens and visual identity

Defined in `web/src/app/globals.css` under `@theme`:

- Brand green: `--color-brand-*` (primary actions)
- Accent blue: `--color-accent-*` (informational)
- Surfaces: `--color-surface`, `--color-canvas`; ink `--color-ink`
- Radius: `--radius-sm|md|lg|xl`; shadows `--shadow-card|raised`
- Motion: `--ease-standard`, `--duration-fast|base`

Rules: enterprise dashboard, desktop-first, subtle transitions only, responsive,
no gradients/glassmorphism, no animation on every element. Preserve existing
copy and layout structure when refactoring.

## Accessibility

- Interactive elements must be real `<button>`/`<a>`; keep existing
  `aria-*` attributes and labels when moving markup.
- Every input needs a label or `aria-label`; icon-only buttons need
  `aria-label`.
- Do not remove focus styles; use `focus-visible` tokens already present.
- Tables must keep their header cells when split into components.

## Type safety

- `strict` TypeScript; no new `any` (142 pre-existing
  `no-explicit-any` errors are tracked in `docs/REFACTORING_AUDIT.md`).
- Prefer `unknown` + narrowing over `any` for catch blocks and API payloads.
- Keep exported prop types next to the component.

## Tests

- `npx vitest run` in `web/` (baseline: 11 files / 95 tests).
- Component tests use Testing Library; assertions go through roles/text, not
  implementation details.
- When extracting a component, keep its test coverage: either move the test with
  the component or extend the existing page test.

## Build and lint gates

- `npx tsc --noEmit`, `npx vitest run`, `npm run build`, `npm run lint`.
- Baseline lint: 148 errors / 11 warnings. Do not add new violations; report
  remaining ones separately (touched-file rule: a refactor may reduce a file's
  count, never increase it).

## Anti-patterns to avoid

- Copy-pasting load/error blocks into every page (audit F-15) — extract a hook or
  shared state boundary.
- Adding a global store for data that one page owns.
- Converting pages to server components as part of an unrelated refactor.
- Fetching the same endpoint twice in one page.
