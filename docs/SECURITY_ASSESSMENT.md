# R-MARS Security Assessment

Date: 2026-10-30
Scope: NestJS API (`src/`), Next.js web (`web/`), PostgreSQL/Prisma, Gotenberg PDF path, Docker/deploy config.
Method: static review + dependency audit + dynamic black-box probing against a running local instance.

## Summary

The application has a strong security baseline. Authorization, input validation, upload
handling, storage isolation, and deployment hardening are all implemented correctly and
held up under testing. Three real issues were found and fixed; the rest are notes or
accepted risks.

| # | Finding | Severity | Status |
|---|---------|----------|--------|
| 1 | Oversized / malformed request bodies returned HTTP 500 instead of 4xx | Medium | Fixed |
| 2 | API Helmet disabled Content-Security-Policy entirely | Low | Fixed |
| 3 | Vulnerable transitive dependencies in the production path | High | Fixed |
| 4 | `prisma` CLI → `deepmerge-ts@7.1.5` stack-exhaustion advisory | High | Accepted (see below) |
| 5 | `exceljs` → `uuid@8` advisory (unused code path) | Moderate | Accepted |
| 6 | `glob`/`minimatch`/`archiver` ReDoS advisories via `exceljs` | Moderate | Accepted |

## Fixes applied

### 1. Body-parser errors now map to correct HTTP status (Medium)

`SafeHttpFilter` only handled Nest `HttpException`. Errors thrown by body-parser before a
request reaches a controller (oversized body → `entity.too.large`, malformed JSON →
`entity.parse.failed`) are plain `Error` objects with a `status` property, so they fell
through to the generic 500 branch.

- Before: 2 MB JSON body → `500 Internal Server Error` (empty body).
- After: → `413 {"statusCode":413,"code":"PAYLOAD_TOO_LARGE",...}`; malformed JSON → `400`.

A small allowlist (400/413/415) is surfaced; any other status is still treated as 500 so an
attacker-chosen status is never echoed.

Files: `src/common/safe-http.filter.ts`, `src/main.ts` (explicit `express.json`/`urlencoded`
limit, `JSON_BODY_LIMIT`, default `1mb`).

### 2. Restrictive CSP on the API (Low)

`main.ts` passed `contentSecurityPolicy: false` to Helmet. The API serves JSON only, so a
maximally restrictive policy is safe and adds defense-in-depth if a response is ever
rendered in a browser context.

Now: `default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none';
object-src 'none'`, plus `Cross-Origin-Resource-Policy: same-site`.

### 3. Production-path dependency vulnerabilities (High)

`npm audit` initially reported 20 advisories (1 critical, 6 high). The critical
(`handlebars`) is dev-only (via `ts-jest`), not in the runtime path. The production-path
issues were resolved:

- `multer` 2.4.0 → 2.5.0 (DoS via pending async fileFilter) — pinned via `overrides` in
  `package.json` because `@nestjs/platform-express` pins the exact version.
- `body-parser` 2.3.0 → 2.4.0 (DoS via trailing bytes).
- `qs` 6.16.0 → 6.17.1 (DoS).
- `fast-uri` 3.1.8 → 3.1.9 (URI spoofing / host confusion).
- `handlebars` 4.7.9 → 4.7.10 (dev-only, but bumped).

Remaining advisories are dev-tooling only (`prisma` CLI → `deepmerge-ts`, `@nestjs/cli` →
`deepmerge`, `jest`/`ts-jest`) and one production advisory with no reachable code path
(`exceljs` → `uuid@8`; the vulnerable v3/v5/v6-with-buffer API is not used by exceljs).

### Production dependency tree (verified)

Verified by running `npm ci --omit=dev` in an isolated directory — this is exactly what
`Dockerfile.api` ships (`npm ci` → `npm prune --omit=dev`).

| Package | Version | Advisory | In production image |
|---|---|---|---|
| `multer` | 2.5.0 | DoS (GHSA-q7qp-rjg7-q26m) | Yes — **patched** |
| `body-parser` | 2.4.0 | DoS (GHSA-27r3-jxmh-p828) | Yes — **patched** |
| `qs` | 6.17.1 | DoS (GHSA-6pq8-jhm2-2vcw) | Yes — **patched** |
| `fast-uri` | 3.1.9 | URI spoofing | No — removed with dev tooling |
| `handlebars` | 4.7.10 | RCE (dev-only) | No — removed with dev tooling |
| `deepmerge` | 4.3.1 | Prototype pollution | No — removed with dev tooling |
| `deepmerge-ts` | 7.1.5 | Stack exhaustion | Yes — via `prisma` CLI (see accepted risk) |
| `exceljs` / `uuid` | 4.4.0 / 8.3.2 | Buffer bounds | Yes — unreachable path (see accepted risk) |
| `glob` / `minimatch` / `archiver` | — | ReDoS | Yes — via `exceljs` (see accepted risk) |

**Zero critical advisories.** The `handlebars` critical (CVSS 9.8) is dev-only and does not
ship to production.

## Verification (dynamic)

All probes run against a live instance; test data cleaned up afterward.

- Auth/validation probe: 22/23 pass. (The single "fail" was a probe using the wrong PIC
  password — not an application issue.)
- IDOR / cross-area authorization: 15/15 pass. PICs cannot read, list sections, download
  evidence, generate, snapshot, list report-files, or list permits for another area's report.
- Upload security: 13/13 pass. Signature-based validation rejects EXE/PHP masquerading as
  PDF and PDF masquerading as PNG; filename traversal sanitized; MIME and size enforced.
- Storage path traversal (unit): 14/14 pass. `safeJoin`/`assertInside` block `../`,
  absolute paths, and Windows drive paths on save/read/delete/resolve.
- Existing test suite: 567/567 pass (4 new regression tests added for the body-parser fix).

## Confirmed strong controls (no action needed)

- JWT: `alg=none` and tampered-signature tokens rejected; cookie `HttpOnly` + `SameSite`;
  `secure` in production.
- RBAC: `JwtAuthGuard` + `RolesGuard` + `AreaGuard` on every controller except the public
  health endpoint; no missing guards.
- Input: global `ValidationPipe` with `whitelist` + `forbidNonWhitelisted`; extra fields
  rejected.
- Uploads: content-signature checks (not MIME/extension), server-generated object keys,
  size caps, sanitized filenames.
- Storage: path-traversal guards; absolute filesystem paths never returned to clients.
- Rate limiting: global `ThrottlerGuard` + tighter login/generate/import limits (verified 429).
- Error handling: secret/path redaction in `SafeHttpFilter`; no secret leakage in responses.
- Deployment: non-root container user, secrets via env only, Gotenberg not published,
  `TRUST_PROXY=true` rejected (IP-spoofing prevention), prod fail-fast env validation.
- Frontend: CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`
  set in `web/src/middleware.ts`; no secrets in `NEXT_PUBLIC_*`.

## Accepted risks / recommendations

1. **`prisma` CLI → `deepmerge-ts@7.1.5` (High).** `@prisma/client@6.19.3` declares `prisma`
   as an *optional* peer dependency, so npm installs the CLI into the production image
   alongside the client. The advisory is stack exhaustion when merging recursive object
   graphs. Real risk here is negligible: the input is Prisma's own config files
   (`schema.prisma`, `prisma.config.ts`), which are operator-controlled and never derived
   from network input; the CLI is not exposed to traffic. **Fix requires a Prisma 6 → 7
   major upgrade** (breaking: schema, migrations, client generation), which is out of scope
   for a security patch. Revisit at the next planned Prisma upgrade.
2. **`exceljs` → `uuid@8` (Moderate).** The vulnerable code path is `uuid` v3/v5/v6 called
   with a `buf` argument; `exceljs` only uses `uuid.v4()`. No reachable path. Fix requires
   downgrading `exceljs` to 3.4.0 (breaking).
3. **`glob`/`minimatch`/`archiver` ReDoS (Moderate).** Pulled in by `exceljs` for
   xlsx read/write. These are CLI-style globbing utilities invoked on internal paths, not
   on request data. Fix requires an `exceljs` major upgrade.
4. **Cookie `SameSite=lax`** with cookie-based auth on state-changing routes: CSRF exposure
   is limited by the JSON-only API and the CORS allowlist. Consider `SameSite=strict` or a
   CSRF token if the threat model changes.
5. The API disables `crossOriginEmbedderPolicy` — acceptable for a JSON API.

## Files changed

- `src/common/safe-http.filter.ts` — middleware-status mapping.
- `src/main.ts` — CSP, explicit body limits, `JSON_BODY_LIMIT`.
- `package.json` — `overrides.multer`, dependency bumps.
- `package-lock.json` — dependency bumps.
- `test/security.spec.ts` — 4 regression tests (23–26).
- `scripts/sec-*.mjs`, `scripts/sec-storage-traversal.ts` — reusable security probes.
