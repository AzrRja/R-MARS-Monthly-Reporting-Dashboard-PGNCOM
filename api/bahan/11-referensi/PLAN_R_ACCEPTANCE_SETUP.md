# PLAN_R_ACCEPTANCE_SETUP — UAT Environment (PLAN R §4)

Date: 2026-10-06 | API: `http://localhost:3100` (dist build, PORT=3100)

## Live Environment

- Database: `rmars-postgres` → `localhost:5435/rmars_dev` (UP, data intact:
  75 devices, 1 LAMPUNG report, 3 UAT users).
- API: NestJS `dist/main.js`, `/health` + `/ready` both OK.
- Gotenberg: `rmars-gotenberg` → `localhost:3000` (UP, visual path available).
- Generated files: `C:\R-MARS\generated\R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx`.
- Baseline snapshot (pre-UAT): `uat-r-snapshot-baseline.json` — 13 rows,
  sha256 `55c840e5…`, subs `0000163…0000174,0000176` (no 0000175).

## Auth

- Test users created via Prisma (bcrypt-12): `uat_admin`/`uat_pic`/`uat_viewer`
  (password `Uat-Pass-123`). JWT cookie `rmars_token`, real login flow used.
- UAT runner: `uat-r-run.js` (50 live checks, cookie-based, no `req.user` injection).
- No production infra touched; all fixtures isolated (`uat-r-conflict*.csv`,
  `uat-r-fail.csv`, `uat-r-results.json`).
