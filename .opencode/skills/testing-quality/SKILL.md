---
name: testing-quality
description: Use when running, writing, or fixing tests in R-MARS (Jest backend specs, Vitest web specs), comparing results with the recorded baseline, validating generated DOCX/PDF output, or reporting verification honestly.
---

# Testing & Quality (R-MARS)

## Commands (backend, repo root)

| Purpose | Command |
|---|---|
| All tests | `npx jest` |
| One file | `npx jest test/section-27-evidence.spec.ts` |
| Type check | `npx tsc --noEmit -p tsconfig.json` |
| Build | `npx nest build` |
| Prisma validate | `npm run prisma:validate` |

Jest: `ts-jest`, `testEnvironment: node`, roots `src/` + `test/`,
`testMatch: **/*.spec.ts`, alias `@/* → src/*`.

## Commands (web, `web/`)

| Purpose | Command |
|---|---|
| Tests | `npx vitest run` |
| Type check | `npx tsc --noEmit` |
| Lint | `npm run lint` |
| Build | `npm run build` |

Vitest: jsdom, `src/test/setup.ts`, alias `@ → src`.

## Baseline (as of 2026-10-20, before refactoring)

| Gate | Expected |
|---|---|
| Backend | 34 suites / 413 tests passing, 0 failing (was 31/381 before Phase 2A-2C) |
| Backend `tsc` | 0 errors (note: 16 generator files carry `@ts-nocheck`) |
| `nest build` | success |
| Web | 11 files / 95 tests passing |
| Web `tsc` | 0 errors |
| Web build | success |
| Web lint | 148 errors / 11 warnings (pre-existing, mostly `no-explicit-any`) |

Any deviation must be reported explicitly as *new* or *baseline*. Never describe
a suite as green without pasting/quoting the actual summary line.

## Test conventions in this repo

- Most specs construct services manually with fake Prisma objects, e.g.
  `const prisma = { report: { findUnique: jest.fn() } }`. No Nest testing module
  is used in most specs.
- Changing a constructor signature breaks manual construction — update every
  affected spec in the same change, or keep the new parameter optional (and say
  why).
- DOCX tests inspect real OOXML from `word/document.xml`; they do not mock
  `DocxTemplateService` internals. Follow that pattern for report output.
- Frontend tests assert through roles/text with Testing Library; component
  helpers live in `web/src/test/`.
- Manual tooling lives in `scripts/`, never in `test/` (Phase 2C). `test/`
  contains only `*.spec.ts`; `jest.config.js` also ignores `<rootDir>/scripts/`.
  `npm run manual:reports` runs the read-only report lister. `check-forbidden.ts`
  and `test-empty-report.js` are legacy/non-runnable; `create-fresh-report.js`
  deletes reports (destructive) — do not wire any of them into automated runs.

## Isolation rules

- Never write into `C:\R-MARS\generated`. Use
  `fs.mkdtempSync(path.join(os.tmpdir(), '...'))` and remove it in `afterAll`.
- Only `test/integration-report-generation.spec.ts` touches the real database
  (`npm run test:integration`). Since Phase 2C it refuses to run unless
  `DATABASE_URL` is local and its database is `rmars_dev`/`rmars_test`/
  `rmars_integration`, and it deletes the report and report-scoped `audit_logs`
  rows it created — on pass and on failure. `RMARS_INTEGRATION_FORCE_FAILURE=1`
  exercises the failure path; leave it unset normally.
- Prefer assertion on exact XML fragments / counts over snapshots; snapshots hide
  unintended structural drift.
- Clean temp files and disconnect Prisma in `afterAll`.

## Generated-document verification

- Structural checks (real output): table count, section count, page breaks,
  header cell text, `O`/`N` counts, absence of `{PLACEHOLDER}` tokens,
  `rId39`/`image21.png` absence when no permit.
- For changes that affect layout, generate into a temp dir and convert to PDF
  with Gotenberg (isolated instance, then stop it).
- Visual acceptance requires actual visual inspection. If images cannot be
  viewed, say "structurally verified, visual acceptance not performed".

## Reporting rules

- Report exact numbers: suites, tests, failures, duration if relevant.
- Distinguish pre-existing lint/type issues from ones you introduced.
- Never claim a test passed without running it in this session.
- If a verification gate fails, stop and report; do not continue with the next
  phase.
- Do not modify a test to make a failing implementation pass unless the test
  itself is demonstrably wrong — and document why.

## Quality gates before declaring a phase done

1. Focused spec(s) for the touched area.
2. Full `npx jest`.
3. `npx tsc --noEmit -p tsconfig.json` + `npx nest build`.
4. Web: `npx vitest run`, `npx tsc --noEmit`, `npm run build`.
5. Lint delta: no new violations in touched files.
6. Protected artifacts unchanged (template hash, `web/temp_fe_out.txt`,
   `generated/` counts).
7. Nothing staged or committed.
