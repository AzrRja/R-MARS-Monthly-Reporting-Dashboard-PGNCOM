# RBAC_MATRIX_N — R-MARS (PLAN N.2 / N.3)

Date: 2026-10-05 | Phase: PLAN N.2, N.3

## Role Definitions

- **ADMIN**: User management, create report, edit report, remove report, import, resolve conflicts, validate, generate, download, snapshot, archive.
- **PIC**: Review report data, validate report, generate DOCX, download generated files, resolve conflicts.
- **VIEWER**: Read reports, read devices, read generated files metadata, download generated files.

## Matrix

| Action | HTTP Endpoint | ADMIN | PIC | VIEWER | Enforced By |
|---|---|:---:|:---:|:---:|---|
| Login | `POST /auth/login` | YES | YES | YES | Public |
| Health | `GET /health` | YES | YES | YES | Public |
| Current User | `GET /auth/me` | YES | YES | YES | `JwtAuthGuard` |
| Manage Users | `POST, GET /auth/users` | YES | NO | NO | `@Roles('ADMIN')` |
| View reports | `GET /reports`, `GET /reports/:id` | YES | YES | YES | `@Roles('ADMIN','PIC','VIEWER')` |
| Create report | `POST /reports` | YES | NO | NO | `@Roles('ADMIN')` |
| Edit/Archive report | `PATCH /reports/:id` | YES | NO | NO | `@Roles('ADMIN')` |
| Remove report | `DELETE /reports/:id` | YES | NO | NO | `@Roles('ADMIN')` |
| Snapshot report | `POST /reports/:id/snapshot` | YES | YES | NO | `@Roles('ADMIN','PIC')` |
| Validate report | `POST /reports/:id/validate` | YES | YES | NO | `@Roles('ADMIN','PIC')` |
| Generate DOCX | `POST /reports/:id/generate` | YES | YES | NO | `@Roles('ADMIN','PIC')` |
| Generate DOCX (direct) | `POST /reports/:id/generate-docx` | YES | YES | NO | `@Roles('ADMIN','PIC')` |
| List report files | `GET /reports/:id/files` | YES | YES | YES | `@Roles('ADMIN','PIC','VIEWER')` |
| Download file | `GET /reports/:id/files/:fileId` | YES | YES | YES* | `@Roles('ADMIN','PIC','VIEWER')` |
| View assembly | `GET /reports/:id/assembly*` | YES | YES | YES | `@Roles('ADMIN','PIC','VIEWER')` |
| View devices | `GET /devices`, `GET /devices/:id` | YES | YES | YES | `@Roles('ADMIN','PIC','VIEWER')` |
| Create/Edit device | `POST, PATCH, DELETE /devices` | YES | NO | NO | `@Roles('ADMIN')` |
| Import master/log | `POST /imports`, `POST /imports/:id/conflicts` | YES | NO | NO | `@Roles('ADMIN')` |
| View imports | `GET /imports`, `GET /imports/:id` | YES | YES | NO | `@Roles('ADMIN','PIC')` |
| Resolve conflict | `POST /imports/conflicts/:cid/resolve` | YES | YES | NO | `@Roles('ADMIN','PIC')` |
| Permit attachments | `POST, DELETE /attachments/permit` | YES | NO | NO | `@Roles('ADMIN')` |
| View permits | `GET /attachments/permit` | YES | YES | YES | `@Roles('ADMIN','PIC','VIEWER')` |

\* **Download Policy**: Download is scoped to `reportId + fileId`. Allowed for all authenticated roles (`ADMIN`, `PIC`, `VIEWER`). Files cannot be downloaded across report boundaries.

Role source-of-truth is always server identity from JWT (`req.user.role`). Client role is never trusted for authorization.
