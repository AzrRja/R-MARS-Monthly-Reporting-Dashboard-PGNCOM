# RBAC_UAT_MATRIX_R — Live RBAC Verification (PLAN R §18, Scenario L)

Date: 2026-10-06 | All probes live via real login + cookie.

| Capability | ADMIN | PIC | VIEWER | Live proof |
|---|---|:---:|:---:|:---:|---|
| Import preview (`POST /imports/devices/preview`) | YES | NO (403) | NO (403) | `L-pic-cannot-import`, `L-viewer-cannot-preview` |
| Import execute (`POST /imports/devices`) | YES | NO | NO | same + A/C imports 201 as ADMIN |
| Conflict resolve (`POST …/resolve`) | YES | YES (per preserved policy) | NO (403) | `L-pic-resolve-per-policy`, `L-viewer-cannot-resolve` |
| Conflict/audit read | YES | YES | NO | routes ADMIN/PIC; viewer scoped out |
| Report validate/generate | YES | YES | NO | O/P 201 as ADMIN; viewer cannot reach privileged buttons (unit) |
| Report read/download own scope | YES | YES | YES | `S-viewer-download-own-scope` 200 |
| Cross-report file access | DENIED (400) | DENIED | DENIED | `S-cross-report-blocked`, `K-idor-file-blocked` |

No new permissions invented. VIEWER stayed read-only throughout (no mutation
succeeded with viewer cookie). Frontend hides privileged actions per role.
