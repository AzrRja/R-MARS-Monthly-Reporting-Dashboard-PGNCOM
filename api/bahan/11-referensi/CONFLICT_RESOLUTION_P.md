# CONFLICT_RESOLUTION_P — R-MARS (PLAN P §8–§13, §19–§20)

Date: 2026-10-05

## Values & Status (§8, §10)

- Allowed: `KEEP_EXISTING`, `ACCEPT_SOURCE`, `MARK_AS_REVIEWED` (validated by DTO + service).
- `KEEP_EXISTING` → enum `RESOLVED`; `MARK_AS_REVIEWED` → enum `REVIEWED` (new enum value, additive migration); `ACCEPT_SOURCE` → `RESOLVED`.
- Original conflict row preserved (never deleted); adds `resolutionType`,
  `resolvedBy` (actor userId), `resolvedAt`, `resolutionMeta` JSON.
- Legacy `decidedBy/decidedAt` now written from auth context (username) for traceability.

## Rules (§9)

- `KEEP_EXISTING`: master untouched; conflict closed; audit records actor + result.
- `MARK_AS_REVIEWED`: no data change; explicit acknowledgement; audit records actor + result.
- `ACCEPT_SOURCE`: only for `MASTER_DATA_CONFLICT:<7 field codes>` anchored by
  `normalizedMatch = sub:<7digits>|line:<n>`. Rejects file/source errors,
  `IDENTITY_AMBIGUITY`, unknown codes, and anything without a subscribe anchor —
  so B04/B05/B06/B13b/SKU/SKUD/0000175/P-1 can never be "resolved" into semantic
  reinterpretation. Updates exactly one whitelisted `Device` field (+ aliasNormalized
  co-update for alias), bumps `ImportLog.updated`, audits before/after.

## Transaction & Concurrency (§12–§13)

```
BEGIN → read conflict → scope-check (importId) → OPEN-check →
stale-check (current master == recorded existing) → apply →
updateMany{where:{id,resolution:UNRESOLVED}} (must affect 1 row) →
audit → COMMIT; else ROLLBACK
```

`updateMany` conditional write is the optimistic guard: concurrent second
resolver gets `CONFLICT_ALREADY_RESOLVED` (409). Stale master edits get
`CONFLICT_STALE`. Covered by tests 12–13.

## API (§19)

`POST /imports/:importId/conflicts/:conflictId/resolve` (new, ADMIN, throttled
30/min) with IDOR scope check; legacy `POST /imports/conflicts/:cid/resolve`
kept for compatibility but hardened to ADMIN + same service path. Body is
`{ resolution }` only — actor fields rejected. Validations: import/conflict
exist, belong together, OPEN, resolvable type, allowed value.

## Master Safety (§11) & Before/After (§20)

Resolution may write `Device` only. `ReportDevice` is never in the write set —
proven by test 16 (snapshot JSON identical after ACCEPT_SOURCE). Before/after
capture the single changed field from actual persisted states, no secret leakage.
