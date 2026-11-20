# PRODUCTION_ENV_N — R-MARS (PLAN N.15)

Date: 2026-10-05 | Phase: N.4, N.9, N.15

## Backend (`.env`, never committed)

| Key | Required | Example | Notes |
|---|---|---|---|
| `DATABASE_URL` | YES | `postgresql://user:password@host:5432/rmars?schema=public` | Prisma datasource |
| `JWT_SECRET` | YES (prod fail-fast) | `<strong-random-32B+>` | Access-token signing; dev fallback only, prod throws if missing/placeholder |
| `JWT_EXPIRES_IN` | NO | `8h` | Default `8h` |
| `WEB_ORIGIN` | NO | `https://app.internal.example` | Comma-separated allowlist; dev default `http://localhost:3000`; never `*` with credentials |
| `GOTENBERG_URL` | NO | `http://gotenberg:3000` | Internal only, never public |
| `NODE_ENV` | NO | `production` | Enables `Secure` cookies, HSTS consideration, JWT fail-fast |
| `PORT` | NO | `3000` | API listen port |
| `STORAGE_*` | Future | — | Local `generated/` in dev; S3/MinIO keys only via secrets manager in prod |

`.env.example` contains placeholders only. `.gitignore` covers `.env`, `.env.local`, `.env.production`.

## Frontend (`web/.env.local`, public only)

| Key | Required | Example | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | YES | `https://api.internal.example` | Public base URL; must send cookies (`credentials: include`); no secrets in `NEXT_PUBLIC_*` |

## CORS (N.9)

`src/main.ts`: `origin` = `WEB_ORIGIN` split allowlist, `methods: GET,POST,PATCH,DELETE`, `credentials: true`. No wildcard.

## Headers (N.10)

`helmet` enabled (CSP off to avoid breaking Next.js, COEP off). Covers `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` (SAMEORIGIN), HSTS in HTTPS production.

## Rate Limiting (N.11)

In-memory `ThrottlerModule` (100 req/min global) + `APP_GUARD ThrottlerGuard`. Tight limits: login 10/min, generate 10/min, validate 20/min. `MULTI_INSTANCE_RATE_LIMITING_REQUIRES_SHARED_STORE` for horizontal scale (Redis not introduced per STOP condition).

## Audit Trail (N.14)

`AUDIT_ACTOR_METADATA_REQUIRED`: current `ImportLog`/`ReportFile`/`PermitAttachment` models lack `userId` actor columns. Recommended future fields: `userId, action, resourceType, resourceId, timestamp`. No historical records invented.
