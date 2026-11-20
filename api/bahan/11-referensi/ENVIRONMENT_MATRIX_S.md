# ENVIRONMENT_MATRIX_S — Environment Matrix (PLAN S §5)

Date: 2026-10-06 | Secrets shown as names only — never values.

| Item | Development | Testing | Staging | Production |
|---|---|---|---|---|
| DATABASE_URL | local `rmars-postgres:5435` | same as dev (isolated schema recommended) | managed Postgres | managed Postgres, secret manager, `<REDACTED>` |
| JWT_SECRET | dev fallback allowed | dev fallback allowed | strong secret required | strong secret required, fail-fast if missing/placeholder |
| JWT_EXPIRES_IN | `8h` default | `8h` | `8h` | `8h` (no refresh tokens — accepted limitation) |
| NODE_ENV | unset/development | `test` | `staging` | `production` (activates Secure cookies) |
| WEB_ORIGIN (frontend origin) | `http://localhost:3000` | `http://localhost:3000` | staging URL | approved HTTPS domain(s), comma-separated |
| NEXT_PUBLIC_API_URL | `http://localhost:3000` | API under test | staging API URL | production API URL (public value, no secret) |
| CORS | allowlist + credentials | allowlist + credentials | staging allowlist | prod allowlist, no `*` |
| Cookie | HttpOnly/Lax, non-Secure OK | HttpOnly/Lax | HttpOnly/Secure/Lax | HttpOnly/Secure/Lax, 8h |
| GOTENBERG_URL | `localhost:3001` (visual only) | n/a | internal | internal only, never public |
| FileStorage | LocalFileStorage (`generated/`) | LocalFileStorage | LocalFileStorage or S3 | S3-compatible REQUIRED (STORAGE_* via secrets) |
| PreviewStore | Memory (30-min TTL) | Memory | Memory (single instance) | Memory OK single-instance; shared store if scaled |
| Rate limiter | in-memory 100/min + route limits | in-memory | in-memory | in-memory OK single-instance; shared store if scaled |
| Logging | warn/error console | warn/error console | structured collection recommended | collection required (OPERATIONAL_REQUIREMENT) |
| Migrations | `prisma migrate dev` allowed | `migrate deploy` | `migrate deploy` after backup | backup → `migrate deploy` → verify → smoke test |
