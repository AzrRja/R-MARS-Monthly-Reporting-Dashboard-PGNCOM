# PRODUCTION_ENV_Q — Environment Configuration (PLAN Q §4.1, §4.7, §4.8)

Date: 2026-10-05

## Verified State

| Key | Rule | Status |
|---|---|---|
| `DATABASE_URL` | Real secret injected at deploy; placeholder only in `.env.example` | PASS — `.gitignore` covers `.env*`; never in frontend |
| `JWT_SECRET` | Fail-fast in production (`auth.module.ts`, `jwt.strategy.ts` throw if missing/placeholder) | PASS |
| `JWT_EXPIRES_IN` | Default `8h`, no refresh tokens (deferred, documented) | PASS_WITH_LIMITATIONS |
| Cookie | `HttpOnly`, `Secure` in prod, `SameSite=Lax`, 8h maxAge; cleared on logout | PASS |
| `WEB_ORIGIN` | Comma-separated allowlist, `credentials:true`, methods `GET,POST,PATCH,DELETE`, no `*` | PASS |
| `GOTENBERG_URL` | Visual-validation only; not in generation path | PASS |
| Frontend | Only `NEXT_PUBLIC_API_URL` (public base URL); no secrets in bundle | PASS (grep-verified) |
| Helmet | Enabled; SafeHttpFilter redacts secrets/paths, stable `{statusCode,code,message}` shape | PASS |

## Production Rules

- Inject secrets via environment/secret manager; never commit `.env*`.
- Production `NODE_ENV=production` activates `Secure` cookies + JWT fail-fast.
- `package.json` dev script is `prisma migrate dev`; production MUST run
  `prisma migrate deploy` (see DATABASE_OPERATIONS_Q.md).
