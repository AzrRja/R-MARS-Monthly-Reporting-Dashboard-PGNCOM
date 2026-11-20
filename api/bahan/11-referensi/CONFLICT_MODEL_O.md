# CONFLICT_MODEL_O — R-MARS (PLAN O §11–§14)

Date: 2026-10-05

## Three Classes (never conflated)

| Class | Meaning | Examples | Stored as |
|---|---|---|---|
| `FILE_SOURCE_CONFLICT` | A: source/file problem | ragged row, duplicate alias/sub/SN in file, invalid cell format | `ConflictRecord.fieldName = FILE_SOURCE_CONFLICT:<reason>` |
| `MASTER_DATA_CONFLICT` | B: incoming row matches existing device but fields differ | `LOCATION_CHANGED`, `ALIAS_CHANGED`, `RADIO_TYPE_CHANGED`, `SERIAL_CHANGED`, `GSM_CHANGED`, `IMEI1_CHANGED`, `IMEI2_CHANGED`, `IDENTITY_AMBIGUITY` (alias/SN matches a different subscribe) | `ConflictRecord.fieldName = MASTER_DATA_CONFLICT:<CODE>`, `existingValue`/`sourceValue` raw, `severity REVIEW_REQUIRED` |
| `DOMAIN_AMBIGUITY` | C: unresolved business semantics | B04/B05/B06/B13b, SKU/SKUD, P-1, 0000175 gap | notes only (`domainNotes`), never ConflictRecords, never auto-corrected |

## Identity for B-matching

1. `subscribeNumber` (primary safe identity), 2. normalized alias fallback,
3. serial-number fallback. First match by subscribe wins; alias/SN hits against
a *different* subscribe produce `IDENTITY_AMBIGUITY`.

## Status & Resolution (§13–§14)

- Reuses existing `ConflictRecord.resolution` (`UNRESOLVED` default, `RESOLVED` via
  `POST /imports/conflicts/:cid/resolve`). No new enums. `IGNORED` is conceptual only.
- PLAN O detects, stores, classifies, displays. No automatic semantic correction.
  Existing masters are never overwritten on conflict — conflicting incoming rows are
  counted as `skipped` and preserved for review.
- UI shows code, field, existing vs incoming, severity, status. Resolution action is
  limited to "Review required" unless a safe rule is confirmed later.
