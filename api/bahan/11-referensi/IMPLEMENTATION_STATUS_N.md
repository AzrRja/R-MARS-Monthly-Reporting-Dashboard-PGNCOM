# IMPLEMENTATION_STATUS_N — R-MARS (PLAN N Closure)

Date: 2026-10-05 | Phase: N.1–N.18 complete

## What Was Implemented

- N.1 Auth: `User` + bcrypt-12 `passwordHash`, `AuthService` login/validate, `JwtStrategy`.
- N.2 RBAC: `ADMIN/PIC/VIEWER`, `RolesGuard` + `@Roles()` on all controllers.
- N.3 API protection: only `POST /auth/login` + `GET /health` public; generate/validate ADMIN/PIC; import/archive ADMIN; read ADMIN/PIC/VIEWER.
- N.4 JWT: `JWT_SECRET` + `JWT_EXPIRES_IN` (8h), prod fail-fast, no hardcoded production secret.
- N.5 Frontend: `/login`, `middleware.ts` cookie redirect, `credentials: include`, HttpOnly `rmars_token` (Secure prod, SameSite Lax), role-gated buttons.
- N.6 File scope: `getFile(reportId, fileId)` compound lookup; IDOR/traversal/arbitrary-path blocked.
- N.7 Upload rules: MIME allowlist, size cap 10MB, filename/objectKey traversal guards; binary-upload gate documented.
- N.8 Gotenberg: `reportId`-only input, server-controlled `TEMPLATE_PATH`, no shell execution.
- N.9 CORS: `WEB_ORIGIN` allowlist, `GET,POST,PATCH,DELETE`, credentials without wildcard.
- N.10 Headers: `helmet` (nosniff, referrer-policy, frameguard, HSTS prod).
- N.11 Throttle: global 100/min + login 10/min + generate 10/min + validate 20/min; in-memory single-instance.
- N.12 Validation: global `ValidationPipe(whitelist, forbidNonWhitelisted, transform)` + decorated DTOs.
- N.13 Errors: `SafeHttpFilter` `{statusCode, code, message}`, secrets/paths redacted.
- N.14 Audit gap documented: `AUDIT_ACTOR_METADATA_REQUIRED`.
- N.15 Env: `.env.example` placeholders; `.gitignore` covers secrets; frontend public-only env.
- N.16 Tests: `test/security.spec.ts` (20) + `web/src/test/auth-security.test.tsx` (4).
- N.17 Regression: all green (see SECURITY_TEST_REPORT_N.md).
- N.18 Docs: all 7 N docs finalized.

## What Was NOT Changed (per constraints)

- Prisma domain: only pre-existing `User`/`UserRole` used; no domain field changes.
- DOCX generator (`ReportAssemblyService`, `ReportWorkflowService`, `ReportGenerator`, validators): untouched.
- Source template: untouched.
- raw/TBD policy (B04/B05/B06/B13b, SKU/SKUD, 0000175, P-1, Jawal/Compiring, O/N, snapshot): preserved.

## Known Limitations

- `AUDIT_ACTOR_METADATA_REQUIRED` — no actor userId columns yet.
- `MULTI_INSTANCE_RATE_LIMITING_REQUIRES_SHARED_STORE` — in-memory only.
- No refresh tokens; 8h access token baseline.
- bcrypt-12 used (spec preferred Argon2id, bcrypt fallback explicitly allowed).
