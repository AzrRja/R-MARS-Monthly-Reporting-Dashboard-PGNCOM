---
name: nestjs-backend
description: Use when editing NestJS code in src/ of R-MARS — controllers, services, DTOs, guards, Prisma access, audit logging, throttling, or error handling — and you need this project's actual layering and validation conventions.
---

# NestJS Backend (R-MARS `src/`)

## Layering

```
controller  → validation (DTO / ValidationPipe) → service → PrismaService | LocalFileStorage
```

Rules observed in this codebase:

- Controllers may only: read params/body, resolve the actor, delegate.
  The one exception to remove over time is
  `report-data/report-evidence.controller.ts` (queries Prisma + streams files).
- Services own business logic and DB writes. Cross-module reuse happens through
  exported providers (`StorageModule` exports `LocalFileStorage`;
  `ReportAssemblyModule` exports `ReportAssemblyService`).
- `main.ts` sets a global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`.
  DTOs must therefore declare every accepted field with `class-validator`.
- `SafeHttpFilter` is the global error filter; keep thrown errors structured.

## Controllers

- Auth: `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles('ADMIN' | 'PIC' | 'VIEWER')`.
  There is no per-report ownership check — do not invent one.
- `@Roles` absent means "any authenticated role" (the guard returns true when
  no metadata exists). Set roles explicitly on new routes.
- The `reports` base path is shared by six controllers; before adding a route,
  search `@Controller('reports` across `src/**/*.controller.ts` and pick a
  segment that does not already exist.
- Resolve actors with `actorFromRequest(req)` and metadata with
  `requestMeta(req)` from `src/audit/audit-actions.ts`. Do not read
  `x-forwarded-for` directly.
- Sensitive/expensive routes get `@Throttle({ default: { limit, ttl } })` using
  constants from `src/common/throttle.config.ts`.
- File responses use `@Res()` + explicit `Content-Type`,
  `Content-Disposition`, `Content-Length`. Never expose filesystem paths.

## Services

- Inject `PrismaService` directly. There is no repository layer; do not add one
  for a single consumer.
- Transactions: only 3 exist (`reports.service.ts`, `device-import.service.ts`,
  `conflict-resolution.service.ts`). Reuse the pattern
  `this.prisma.$transaction(async (tx) => …)` when a multi-row write must be
  atomic. Filesystem writes are never transactional with the DB; compensate
  explicitly.
- Optional dependencies declared with `@Optional()` exist as testing escape
  hatches (e.g. `ReportGeneratorService` storage root, `PermitService`). Do not
  copy that pattern for new required collaborators — a missing collaborator
  should fail at boot.
- Keep services under ~250 lines. If a service starts owning two unrelated
  tables/workflows, extract the narrower one (see audit F-07).

## DTO validation

- One DTO per request shape in `dto/` next to the module.
- Use `class-validator` decorators; no manual `if (!body.x)` validation in
  controllers.
- Identifiers stay `string`. Numeric measurements may be `number` or a numeric
  string only where the existing DTO already allows it.
- Cross-field rules (period start/end, evidence slot) live in the service or in
  `report-data/section-validation.ts`, not in the controller.

## Errors and logging

- Domain failures: `new BadRequestException({ code: 'SOME_CODE', message: '…' })`.
  Existing codes are part of the API contract — search before adding.
- Not found: `NotFoundException`; auth: `UnauthorizedException`/`ForbiddenException`.
- Never leak stack traces, absolute paths, or Prisma errors to clients.
- Log with `Logger` (context = service name). Do not log secrets, tokens,
  object keys with absolute paths, or full request bodies.

## Prisma

- Generated client from `prisma/schema.prisma` (19 models). Do not hand-write
  SQL.
- Use `select`/`include` deliberately; report generation loads snapshots via
  `reportDevice`.
- Soft deletion is not used; `DELETE` endpoints remove rows. Do not add
  cascading deletes without checking FK behavior.
- Do not create migrations for refactors. Schema changes require an explicit
  request.

## Testing expectations

- Every service change must keep `npx jest` green (baseline 34 suites / 413
  tests).
- Prefer extracting pure functions (mapping, formatting, validation) so they can
  be unit-tested without a DB.
- If a spec constructs services manually (most do), adding a constructor
  parameter breaks it — either keep the parameter optional or update every
  spec in the same change and say so.

## Anti-patterns to avoid here

- Business logic in controllers (F-06).
- `as any` casts on Prisma results (`(this.prisma as any).reportEvidence`).
  New code must use the generated types.
- New `@ts-nocheck` files. Existing ones are tracked in
  `docs/REFACTORING_AUDIT.md` (F-01) and must only shrink.
- Duplicating helpers that already exist in `src/common/`.
