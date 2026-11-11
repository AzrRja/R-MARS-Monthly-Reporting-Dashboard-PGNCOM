# R-MARS — Backup & Restore Drill Report

Date: 2026-11-06 | Status: **PASSED** | Performed by: automated session (Phase 3B, Task A)

Scope: DEV database (`rmars_dev`) only. No production system touched. No DEV records
created, modified, or deleted. No H3 migration applied. No Git operations.

---

## 1. Environment verification

| Item | Verified value |
|---|---|
| Container | `pgncom_postgres` |
| Image | `postgres:15-alpine` |
| Status | `Up 6 hours` |
| Port mapping | `0.0.0.0:5433->5432/tcp` |
| Server version | `15.19` |
| Database | `rmars_dev` |
| Role | `pgncom` (password redacted throughout) |
| Databases present before drill | `pgncom_reports`, `postgres`, `rmars_dev`, `template1` |

---

## 2. Backup creation

Command executed (inside the container, so no host PostgreSQL tooling required):

```
docker exec pgncom_postgres pg_dump -Fc -U pgncom -d rmars_dev -f /tmp/rmars-dev-pre-h3.dump
```

Result: **success**, no errors emitted.

### Transfer off-container

Command executed:

```
docker cp pgncom_postgres:/tmp/rmars-dev-pre-h3.dump \
         C:\Users\USERMS~1\AppData\Local\Temp\opencode\rmars-backups\rmars-dev-pre-h3.dump
```

The dump was deliberately **not** placed inside the repository: `.gitignore` contains no
`dump`/`backup` rule, so a binary dump in the working tree could be accidentally committed
later. The pre-approved external directory was used instead.

**Durability caveat:** the chosen location is on the host but is not off-host encrypted
storage. The documented procedure (`bahan/11-referensi/BACKUP_RESTORE_S.md`) requires
off-host encrypted storage with 30 daily + 12 monthly retention. That remains an open
infrastructure requirement and is **not** satisfied by this drill.

### Integrity

| Check | Value |
|---|---|
| Container file size | 123,974 bytes |
| Host file size | 123,974 bytes |
| Container SHA-256 | `3516439406d661a24daba8280892c1b69bc048b4f27291c55efa73d1d56e0280` |
| Host SHA-256 | `3516439406D661A24DABA8280892C1B69BC048B4F27291C55EFA73D1D56E0280` |
| Transfer integrity | **MATCH** (case differs only, hash comparison is case-insensitive) |
| Archive format | custom-format (`pg_restore -l` → 122 TOC entries) |
| Archive dbname field | `rmars_dev` |
| Archive created | `2026-11-06 08:33:37 UTC` |

---

## 3. Restore drill

### Disposable database

```
docker exec pgncom_postgres createdb -U pgncom -O pgncom rmars_restore_drill
```

Confirmed the database did not previously exist before creating it. Confirmed present in
`pg_database` after creation. **It has intentionally NOT been dropped** — see §6.

### Restore

Two transfer/restore attempts were needed; recorded for accuracy:

1. `pg_restore` piped from the host via `<` failed — PowerShell does not support input
   redirection. No data was written.
2. `pg_restore` run directly against the container path failed with
   `FATAL: role "root" does not exist` — `docker exec` defaults to user `root`, while the
   database role is `pgncom`. No data was written.
3. Successful command:

```
docker cp <host dump> pgncom_postgres:/tmp/restore-drill.dump
docker exec -u postgres pgncom_postgres pg_restore -Fc -U pgncom \
    -d rmars_restore_drill /tmp/restore-drill.dump
```

Result: **success**, no errors emitted. 20 tables restored in `public`.

Note: the dump was copied into the container a second time under a distinct filename
(`/tmp/restore-drill.dump`) rather than reusing `/tmp/rmars-dev-pre-h3.dump`, so the
original backup artifact was never overwritten. Its checksum was re-verified after the
copy and still matched.

---

## 4. Verification results

### 4.1 Referential integrity — restored database

| Check | Result |
|---|---|
| `report_devices.device_id` orphans | 0 |
| `report_files.report_id` orphans | 0 |
| `permit_attachments.report_id` orphans | 0 |
| `report_evidences.report_id` orphans | 0 |
| `report_evidences.report_device_id` orphans | 0 |

### 4.2 Migration ledger continuity

| Item | Value |
|---|---|
| Applied migrations in restored DB | 13 |
| Migration folders on disk | 14 |
| Difference | 1 |

The single-migration difference is the **expected** known gap: H3
(`20261105120000_restrict_device_condition_history_delete`) exists on disk but is not
applied to `rmars_dev`. The restored copy faithfully reproduces the source state. No gaps
or unexpected ledger rows were found.

### 4.3 Constraint state — restored database

```
FOREIGN KEY (device_id) REFERENCES devices(id) ON UPDATE CASCADE ON DELETE CASCADE
```

This confirms H3 is **not** applied, matching the source database exactly. This drill
therefore did **not** apply H3.

### 4.4 Row-count parity — `rmars_dev` vs `rmars_restore_drill`

| Table | DEV | Restored | Match |
|---|---|---|---|
| devices | 77 | 77 | YES |
| reports | 10 | 10 | YES |
| report_devices | 80 | 80 | YES |
| report_files | 1 | 1 | YES |
| permit_attachments | 2 | 2 | YES |
| report_evidences | 6 | 6 | YES |
| audit_logs | 2071 | 2071 | YES |
| users | 6 | 6 | YES |
| user_areas | 8 | 8 | YES |
| device_condition_history | 11 | 11 | YES |
| import_logs | 1 | 1 | YES |

**Interpretation note:** these counts are used here strictly as a *restore-fidelity*
measure — they prove the restored copy is identical to the source at dump time. They are
**not** used as business acceptance criteria. The DEV source is known to contain 2 test
devices and 7 test reports (Phase 2 findings), so "77 devices" and "10 reports" are not
correct production values and must not be treated as targets.

### 4.5 Source immutability

| Check | Baseline | After drill |
|---|---|---|
| `rmars_dev` devices | 77 | 77 |
| `rmars_dev` reports | 10 | 10 |

`rmars_dev` was not modified by this drill.

---

## 5. Conclusions

**A verified backup now exists and a verified restore path exists.**

- Backup created, transferred off-container, checksum-verified, and format-validated.
- Restore completed cleanly into a disposable database.
- Referential integrity, ledger continuity, constraint state, and row parity all verified.
- `rmars_dev` untouched; H3 not applied; no records deleted or modified.

**What this drill does NOT establish:**

- No off-host encrypted backup storage exists yet. The dump sits on this host.
- No nightly schedule, WAL archiving, retention policy, or automation is in place.
- The documented RPO/RTO targets (≤24h / ≤4h) are not being met by anything automated.
- The backup has not been encrypted at rest.
- A production backup has still never been taken or verified.

---

## 6. Open items requiring approval

1. **`rmars_restore_drill` must not be dropped** until this report is reviewed and
   separately approved. It currently exists and is intact.
2. Off-host encrypted storage location, retention, and scheduling.
3. Whether to re-run the drill as a recurring quarterly exercise, as the documented
   procedure requires.

---

## 7. Reproduce commands

All read-only or drill-scoped; none to be run against `rmars_dev` for writes.

```bash
# Backup
docker exec pgncom_postgres pg_dump -Fc -U pgncom -d rmars_dev -f /tmp/rmars-dev-pre-h3.dump
docker cp pgncom_postgres:/tmp/rmars-dev-pre-h3.dump <host-backup-dir>/rmars-dev-pre-h3.dump

# Integrity
docker exec pgncom_postgres sha256sum /tmp/rmars-dev-pre-h3.dump
Get-FileHash -Algorithm SHA256 <host-backup-dir>/rmars-dev-pre-h3.dump

# Restore drill (disposable DB only — never rmars_dev)
docker exec pgncom_postgres createdb -U pgncom -O pgncom rmars_restore_drill
docker cp <host-backup-dir>/rmars-dev-pre-h3.dump pgncom_postgres:/tmp/restore-drill.dump
docker exec -u postgres pgncom_postgres pg_restore -Fc -U pgncom -d rmars_restore_drill /tmp/restore-drill.dump

# Verification
docker exec pgncom_postgres psql -U pgncom -d rmars_restore_drill -tAc \
  "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'"
docker exec pgncom_postgres psql -U pgncom -d rmars_restore_drill -tAc \
  "SELECT count(*) FROM _prisma_migrations"
docker exec pgncom_postgres psql -U pgncom -d rmars_restore_drill -tAc \
  "SELECT pg_get_constraintdef(oid) FROM pg_constraint \
   WHERE conname='device_condition_history_device_id_fkey'"
```
