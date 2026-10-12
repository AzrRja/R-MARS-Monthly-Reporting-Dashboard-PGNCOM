# DEPLOYMENT_REPORT_D — Production Deployment (R-MARS v1.0.0-rc.1)

Date: 2026-10-06

## What Was Built (infra-only, no business logic changed)

- `Dockerfile.api` — multi-stage NestJS image (prod deps only, non-root `app`,
  healthcheck on `/health`, CMD `prisma migrate deploy && node dist/main.js`).
- `web/Dockerfile` — Next.js standalone image (non-root, healthcheck).
- `web/.dockerignore` — context 700MB → 3.6kB (node_modules/.next excluded).
- `docker-compose.prod.yml` — postgres 16 + api + web + internal gotenberg;
  all secrets via env file (`:?` fail-fast), no secrets baked in images.
- `.env.prod.example` — placeholders only. `package.json` gains `start:prod`.
- `web/next.config.ts` gains `output: "standalone"` (deployment config).
- `DocxTemplateService.TEMPLATE_PATH` honors `TEMPLATE_PATH` env (dev fallback
  unchanged); API image bundles the template at `/app/assets/template.docx`.

## Fixes Found During Deployment Verification

1. Web build context 700MB+ (no `.dockerignore`) → build timed out at 5 min.
   Fixed with `web/.dockerignore`; strict `npm ci` peer conflict (vitest vs
   `@types/node`) fixed with `--legacy-peer-deps` (matches local behavior).
2. 9 report-generator classes missing `@Injectable()` — Nest instantiated them
   WITHOUT injecting `DocxTemplateService`, so generate failed with
   `GENERATION_FAILURE: Cannot read properties of undefined (reading
   'findTablesByGridCols')` on a FRESH database. Pre-existing latent bug: it was
   masked in dev/UAT because unit tests construct services manually and the dev
   DB path never hit a cold generate in this flow. Fixed by adding the decorator
   (DI-only change, zero business-logic change).
3. `generated/` volume root-owned → `EACCES` as USER app. Fixed: image-local dir
   with correct ownership; compose mount commented out with S3 guidance.

## Verification (isolated stack `rmars-prodtest`, throwaway creds, shifted ports)

- Images: `rmars-api:rc1` (~165MB), `rmars-web:rc1` (~76MB).
- `migrate deploy` ran automatically on container start (clean).
- Smoke `scripts/smoke-release.js` (fixed 2 latent runner bugs: FormData payload
  assignment + empty-DB report bootstrap): 8/8 PASS — LOGIN/HEALTH/REPORT
  LIST/PREVIEW(75)/VALIDATE/GENERATE/DOWNLOAD/AUDIT.
- Prod-test DB after smoke: 75 devices, 13 snapshot rows, 17 audits.
- Web `/` → 307 to `/login`, `/login` 200.
- Full regression after source changes: backend 128/128, frontend 46/46,
  tsc both PASS, web build PASS.
- Temp stack torn down (`down -v`); throwaway env removed.

## Verdict

DEPLOYMENT: VERIFIED — production-like stack builds, migrates, serves, and
passes smoke end-to-end. Remaining production work is environmental (real
secrets, managed Postgres + backups, S3 binding, TLS/domain, log collection),
per Plan S runbooks. No application blocker.
