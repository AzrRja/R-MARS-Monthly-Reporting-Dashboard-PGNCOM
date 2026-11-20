# RBAC_RELEASE_S — Final RBAC Matrix (PLAN S §13)

Date: 2026-10-06 | Policy unchanged from Plans N–R (live-verified in Plan R UAT).

| Capability | ADMIN | PIC | VIEWER |
|---|---|:---:|:---:|:---:|
| Login / health / ready | YES | YES | YES |
| Manage users | YES | NO | NO |
| Create/edit/remove report, archive | YES | NO | NO |
| Snapshot report | YES | YES | NO |
| Validate / generate report | YES | YES | NO |
| Read reports / devices / files / permits | YES | YES | YES* |
| Import preview / execute | YES | NO | NO |
| View imports / conflicts / audit | YES | YES | NO |
| Resolve conflicts (explicit) | YES | YES | NO |
| Add conflict record (manual) | YES | NO | NO |

*VIEWER reads own-scope reports/files only (IDOR-scoped). No permission invented
or changed. Enforcement: `JwtAuthGuard` + `RolesGuard` from server JWT identity.
