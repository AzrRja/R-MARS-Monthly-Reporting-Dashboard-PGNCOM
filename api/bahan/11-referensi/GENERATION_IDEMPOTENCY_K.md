# GENERATION_IDEMPOTENCY_K — R-MARS (PLAN K)

**SOURCE FILES WERE NOT MODIFIED — PRISMA FULL DOMAIN STAYS NO-GO**

Generated: 2026-10-05 | Phase: PLAN K
Input: `REPORT_LIFECYCLE_K.md`, `FINAL_DOMAIN_CONTRACT` (snapshot FK+copy), `prisma/schema.prisma` (`Report.reportVersion` Int, `ReportFile`), `IMPLEMENTATION_STATUS_J` (Gotenberg proven), `F2_DECISION_GATE_REPORT` (7 CONFIRM)

## 1. Idempotency Key

```
idempotencyKey = hash(reportId + ":" + reportVersion + ":" + templateHash + ":" + snapshotHash)
```

- `reportId` — `Report.id` UUID
- `reportVersion` — `Report.reportVersion` Int (`1` initially)
- `templateHash` — SHA256 of `MONTHLY REPORT REGION I AREA LAMPUNG September.docx` (6,763,476 bytes, `e3d541a0f9eae3394c738c70e48a54c934760c93f1b757ded1eebcf58c9b187b`)
- `snapshotHash` — SHA256 of `reportDevices` sorted `subscribeNumberRaw` joined by `,` (`0000163,0000164,…,0000176` gap `0000175` preserved, 13 LAMP)

All server-side derived, never from request body.

## 2. Reuse Rule

`POST /reports/:id/generate` (see `API_CONTRACT_K.md`):

1. Compute `idempotencyKey`
2. Query `ReportFile` where `reportId=:id` and `templateVersion=templateHash` (latest `reportVersion`)
3. If a row exists with `fileName` containing `_v${reportVersion}` **and** `objectKey` file exists on disk **and** `snapshotHash` matches (recomputed from current `reportDevices`), **reuse**:
   - Return `200` with `reused:true`, `reportFile: existing`, `generatedHash` (SHA256 of existing file)
   - Do not create duplicate file, do not increment `reportVersion`, do not re-run Gotenberg
4. Otherwise (version bumped, snapshot re-taken, template replaced), generate new DOCX `_v${reportVersion+1}` after successful `structural+fidelity` PASS, persist new `ReportFile` (`fileType DOCX`, `templateVersion=templateHash`), return `reused:false`

## 3. Versioning

- `Report.reportVersion` starts `1`, incremented **only after** successful `GENERATED` with changed input (new `snapshotHash` or `templateHash`)
- Successful idempotent reuse does **not** increment
- Failed generation (`VALIDATION_FAILURE`, `GENERATION_FAILURE`, `STRUCTURAL_VALIDATION_FAILURE`) never increments and never creates `ReportFile`

## 4. Concurrency Guard

In-memory `Map<reportId, Promise>` `generationInProgress`:

- Second `POST /reports/:id/generate` while `GENERATING` → `409 Conflict` `{error: "GENERATION_IN_PROGRESS", retryAfter: 2}`
- Guard is per-process (no Redis); sufficient for Plan K
- `finally Map.delete(reportId)` releases guard on success or failure

## 5. Storage

`ReportFile.objectKey` is dev filesystem path `generated/R-MARS_REGION-I_…_vN.docx`. Production MinIO/S3 is **pending** — `objectKey` will be `s3://…` when introduced, but idempotency logic unchanged.

## 6. Failure Idempotency

- `VALIDATION_FAILED` → no `ReportFile`, version not bumped, retry safe
- `GENERATION_FAILED` / `STRUCTURAL_VALIDATION_FAILURE` → no `GENERATED` mark, no `ReportFile`, retry safe

## Traceability

`REPORT_LIFECYCLE_K`, `FINAL_DOMAIN_CONTRACT` (AGENTS §7 snapshot), `PRISMA_GO_GATE` (CONDITIONAL GO), `F2.1` 14 detail OK.
