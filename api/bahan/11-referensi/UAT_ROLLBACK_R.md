# UAT_ROLLBACK_R — Failure / Rollback Test (PLAN R §27)

Date: 2026-10-06 | Fixture `uat-r-fail.csv` (missing alias/SN, bad subscribe).

- Import of the all-invalid file → 400 `SCHEMA_INVALID`/`No valid rows`,
  no `Device` mutation, no `ImportLog` execution row for the failed attempt.
- Transactional unit test (Plan O #17) proves mid-transaction failure rolls back
  fully (no `Device`/`ImportLog`/`ConflictRecord` partial state).
- Live device count stayed 75/75 unique; snapshot hash unchanged after the
  failed attempt. Audit contains only the operations that actually executed
  (no phantom `IMPORT_EXECUTED` for the rejected file).
