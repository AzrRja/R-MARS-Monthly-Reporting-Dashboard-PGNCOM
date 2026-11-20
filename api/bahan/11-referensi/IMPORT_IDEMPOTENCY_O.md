# IMPORT_IDEMPOTENCY_O — R-MARS (PLAN O §8)

Date: 2026-10-05

## Identity = SHA256(file bytes)

- Hash computed over raw upload bytes (`sha256Bytes`), before any parsing.
- Before commit, `importDevices` looks up `ImportLog` by `{ fileHash, status in [SUCCESS, SUCCESS_WITH_CONFLICTS] }`.
- On hit: returns `{ reused: true, importId: <existing>, inserted/skipped/failed, conflicts }`. No new `Device`, `ImportLog`, or `ConflictRecord` rows.
- Filename is NEVER the identity (renames do not bypass the check).

## Preview Cache

- A validated preview's raw buffer is cached in-memory under `importId = fileHash[0:32]` (TTL 30 min).
- `POST /imports/devices?importId=` reuses the exact validated bytes — no reinterpretation between preview and commit.
