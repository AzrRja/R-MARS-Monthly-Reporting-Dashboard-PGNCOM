---
name: safe-refactoring
description: Use before any behavior-preserving refactor in R-MARS — splitting services, extracting helpers, removing duplication, un-typing `any`, or cleaning modules — to keep changes incremental, reversible, and verified against the recorded baseline.
---

# Safe Refactoring (R-MARS)

## Non-negotiables

- Preserve all existing working-tree changes. The repo is intentionally dirty
  (52 modified / 23 untracked at baseline); do not reset, clean, stash, checkout,
  or reformat unrelated files.
- Never stage or commit unless explicitly asked.
- Never modify `new template/MONTHLY REPORT Template.docx`
  (SHA-256 `8A76677307D81901F1417DBA051F845BD3AB7D0923F13C7DB555D91F56437D8C`).
- Never touch `web/temp_fe_out.txt` (metadata-only inspection allowed).
- No migrations, no DB cleanup, no writes into `C:\R-MARS\generated`.
- No dependency or framework upgrades during a refactor.

## Before each step

1. `git status --porcelain` and record the current diff for the files you intend
   to touch.
2. Read `docs/REFACTORING_AUDIT.md` for the finding you are addressing.
3. Identify call sites: `grep` for the symbol, constructor, and DTO across
   `src/`, `test/`, `web/`.
4. Identify the tests that pin the behavior (most module behavior has a spec).
5. Write down the invariant you must not change:
   routes, status codes, DTO shape, role checks, XML structure, file names,
   object keys, audit actions.

## Step size

- One concern per change. If a diff needs two paragraphs to explain, split it.
- Pure helper extraction first; dependency injection and module wiring last.
- Move code, do not rewrite it, when the goal is extraction. Behavior changes are
  a separate change with their own tests.
- Keep constructors compatible: adding a required parameter breaks every manual
  spec construction. Prefer adding it at the end and updating all specs in the
  same commit-sized change; do not hide it behind `@Optional()` unless the
  optionality is real.

## When to introduce an abstraction

Introduce it only if at least two of these hold:

- Two or more call sites already duplicate the logic (e.g. image magic-byte
  sniffing in `evidence.util.ts` and `permit.util.ts`).
- The logic has external IO that blocks testing (Gotenberg HTTP calls).
- The module has crossed ~250 lines while owning unrelated tables/workflows.
- A single change currently requires editing three unrelated files.

Do not create:

- a repository layer over Prisma for one consumer,
- a factory/provider for something constructed once,
- a generic "utils" module with unrelated functions,
- interfaces with a single implementation and no test seam.

## When to split a module

Split along existing seams, not by line count:

- `DocxTemplateService`: template/ZIP access vs table geometry vs header reflow
  vs document metadata patches (see audit F-03). Keep the public methods used by
  section services stable during the split.
- `ReportGeneratorService`: orchestration vs storage access vs file naming vs
  persistence (F-02).
- `ReportWorkflowService`: workflow vs Gotenberg transport (F-04).
- `ReportDataService`: section writes vs evidence upload/storage (F-07).

## Removing `@ts-nocheck` (F-01)

- One file per change, smallest first (`permit.service.ts`,
  `validation/*.validator.ts`, then sections, then `docx-template.service.ts`).
- Add explicit local types for the row shapes passed between assembly and
  sections before removing the pragma.
- Run `npx tsc --noEmit` after each file and the focused spec.
- Do not introduce `// @ts-ignore` as a replacement. If a cast is unavoidable,
  use a narrow local interface, not `any`.

## Duplicate code assessment

Before merging duplicates, confirm the copies are semantically identical:

- `isoToDisplay` vs `isoToDisplayOrRaw` differ deliberately for legacy data —
  do not merge blindly.
- `detectImageKind` (evidence) vs `detectPermitKind` (permit) differ by PDF
  support — extracting a shared magic-byte core is safe; replacing one with the
  other is not.
- Period formatting in `report-assembly.service.ts` and
  `report-generator.service.ts` is truly duplicated.

## Verification after each step

1. Focused spec(s).
2. `npx jest` (expect 34 suites / 413 tests unless you added tests).
3. `npx tsc --noEmit -p tsconfig.json` + `npx nest build`.
4. Web only: `npx vitest run`, `npx tsc --noEmit`, `npm run build`.
5. Lint: no new violations in touched files.
6. Protected artifacts unchanged.
7. `git status` shows only intended files changed (plus the pre-existing dirty
   set).

If any gate fails: stop, revert only your own edit (by re-editing the file, not
by `git checkout`), and report the failure with the exact command output.

## Rollback without destructive Git

- Keep changes small enough to undo by re-editing.
- Do not use `git stash`, `git reset`, `git checkout --`, or `git clean`.
- If a change must be abandoned, restore the original text of the affected
  hunk(s) manually and re-run the gate.

## Reporting

For each refactor step, report: files changed, architectural benefit, exact test
counts, typecheck/build results, remaining risks, and confirmation that protected
artifacts are untouched. Distinguish baseline issues from new ones.
