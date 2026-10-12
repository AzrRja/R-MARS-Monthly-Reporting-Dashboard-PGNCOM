# RATE_LIMIT_RELEASE_S — Rate Limiter Release Check (PLAN S §11)

Date: 2026-10-06

## Protected Routes (all `@Throttle`, global `ThrottlerGuard`, in-memory)

| Route | Limit |
|---|---|
| Global default | 100/min |
| `POST /auth/login` | 10/min |
| `POST /reports/:id/generate` + `generate-docx` | 10/min |
| `POST /reports/:id/validate` | 20/min |
| `POST /imports/:id/conflicts/:cid/resolve` | 30/min |

Limits NOT weakened. Single-instance behavior correct; distributed deployment
requires a shared store (OPERATIONAL_REQUIREMENT, no code change needed beyond
throttler storage binding).
