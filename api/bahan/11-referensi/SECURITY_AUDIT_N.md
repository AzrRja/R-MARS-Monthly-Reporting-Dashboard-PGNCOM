# SECURITY_AUDIT_N — R-MARS (Historical N.0 Audit vs Post-N Implementation State)

Generated: 2026-10-05 | Phase: PLAN N.0 (Audit) & PLAN N.18 (Closure)
Codebase: `C:\R-MARS` — NestJS 11 + Prisma 6.19.3 safe subset (F2.1 normalized, raw-only) + Next.js 16.3.8 `web/`

---

## 1. Historical N.0 Pre-Implementation Audit (Read-Only State at Phase Start)

At the start of PLAN N.0, inspection revealed:

| Area | Historical State (N.0) | Historical Risk |
|---|---|---|
| NestJS Auth | NONE — no AuthModule wired in `app.module.ts`, no guards bound | CRITICAL — API endpoints were unprotected |
| Frontend Auth | No `/login`, no `middleware.ts`, no session gating | CRITICAL — unauthenticated access allowed |
| Database Model | `User` model migration was in git history but unused by application controllers | CRITICAL — no identity mapping |
| API Authorization | All 12 endpoint groups public, no `@Roles()` enforcement | HIGH — generate, import, validate open |
| Input Validation | Plain DTO classes without `class-validator` decorators | HIGH — arbitrary fields accepted |
| Rate Limiting | No rate limiter bound | HIGH — login/generate susceptible to brute-force |
| Security Headers | No `helmet`, no CORS configuration with credentials support | HIGH — missing transport/frame/MIME headers |
| Error Masking | No global exception filter — risk of error detail leak | MEDIUM |
| Secret Config | Missing production environment template for `JWT_SECRET`, `WEB_ORIGIN` | MEDIUM |

---

## 2. Post-N Implementation State (Verified After Phase N.1–N.18)

Every risk identified in Section 1 is now mitigated in code and verified by automated tests:

| Area | Current Implementation (Post-N) | Status | Test Coverage |
|---|---|:---:|---|
| **Authentication** | NestJS `AuthModule` with `bcryptjs` (cost 12), `JwtModule` (HS256, 8h expiry, prod fail-fast), `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`. Sets `HttpOnly`, `Secure` (prod), `SameSite=Lax` cookie `rmars_token`. | **PASS** | `test/security.spec.ts` #9, #10, N.1 |
| **Frontend Auth Gate** | `web/src/app/login/page.tsx` login form, `web/src/middleware.ts` redirecting unauthenticated requests to `/login`, client `authApi.me()` role fetch with redirect on 401. No sensitive tokens in `localStorage`. | **PASS** | `web/src/test/auth-security.test.tsx` #19, #21 |
| **RBAC Authorization** | `RolesGuard` + `@Roles('ADMIN','PIC','VIEWER')` enforced across all controllers. `JwtAuthGuard` applied across `reports`, `devices`, `imports`, `attachments`, `report-files`, `report-assembly`. Only `POST /auth/login` and `GET /health` are `@Public()`. | **PASS** | `test/security.spec.ts` #1–#8, RBAC test |
| **File Security** | `GET /reports/:id/files/:fileId` strictly scoped by `where: { id: fileId, reportId }`. IDOR, cross-report download, and arbitrary paths rejected. Stored `ReportFile` record resolved server-side; no `readFile(userPath)`. | **PASS** | `test/security.spec.ts` #11, #12 |
| **Metadata & Upload Security** | `CreatePermitAttachmentDto` & `CreateReportFileDto` validate filenames against traversal (`..`, separators, control chars); MIME allowlist (`pdf`, `jpeg`, `png`); file size capped (10MB). Upload rules prepared for binary uploads. | **PASS** | `test/security.spec.ts` #13, #15 |
| **DOCX / Gotenberg Security** | Generation input restricted to `reportId`. Template path is server-controlled constant (`DocxTemplateService.TEMPLATE_PATH`). No shell command execution. Gotenberg isolated from client input. | **PASS** | `scripts/validate_generated_docx.js` 24/24 PASS |
| **Input Validation** | Global `ValidationPipe` with `whitelist: true, forbidNonWhitelisted: true, transform: true`. All request DTOs decorated with `class-validator` decorators. Extra/malicious fields rejected with 400. | **PASS** | `test/security.spec.ts` #14, #15 |
| **CORS** | Configured via `WEB_ORIGIN` allowlist (comma-separated, dev default `http://localhost:3000`). Wildcard `*` prohibited when credentials enabled (`credentials: true`). Methods restricted to `GET, POST, PATCH, DELETE`. | **PASS** | `test/security.spec.ts` #16 |
| **Security Headers** | `helmet()` active for `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` (SAMEORIGIN), HSTS in HTTPS production. CSP configured not to break Next.js. | **PASS** | `src/main.ts` |
| **Rate Limiting** | `@nestjs/throttler` (in-memory, 100 req/min global) with `APP_GUARD ThrottlerGuard`. Tight limit `@Throttle({ default: { limit: 10, ttl: 60000 } })` on `POST /auth/login` and `POST /reports/:id/generate`. | **PASS** | `test/security.spec.ts` #17 |
| **Safe Error Handling** | Global `SafeHttpFilter` returns `{ statusCode, code, message }`. Redacts `JWT_SECRET`, `DATABASE_URL`, `GOTENBERG_URL`, and internal filesystem paths. Full stack traces logged server-side only. | **PASS** | `test/security.spec.ts` #18 |
| **Secrets & Environment** | `.env.example` documented with placeholders. `.gitignore` covers `.env`, `.env.local`, `.env.production`. Frontend uses only `NEXT_PUBLIC_API_URL` (no backend secrets exposed). | **PASS** | Audit & git status inspection |

---

## 3. Documented Limitations (Preserved for Future Work)

1. `AUDIT_ACTOR_METADATA_REQUIRED`: Existing models (`ImportLog`, `ReportFile`, `PermitAttachment`) do not yet store the `userId` of the actor performing mutations. Future schema migration required once PIC signs off on full domain.
2. `MULTI_INSTANCE_RATE_LIMITING_REQUIRES_SHARED_STORE`: Single-instance in-memory rate limiting is currently active. Horizontal multi-instance scaling requires a Redis-backed storage provider.
3. Refresh token mechanism not implemented; 8-hour access token via HttpOnly cookie is current baseline.
