# FILE_STORAGE_RELEASE_S — File Storage Release Check (PLAN S §9–§10)

Date: 2026-10-06 | Decision: LOCAL for dev/single-instance; STORAGE_PRODUCTION_REQUIRED (S3-compatible) for scaled production.

## Verified

- `FileStorage` interface (`save/read/exists/delete/resolvePath`) + `LocalFileStorage`
  bound via `StorageModule`; traversal rejected (absolute/`..` blocked); writes
  confined under `generated/`.
- `ReportFile.objectKey` is server-resolved metadata, never client input; download
  scoped `reportId+fileId`; DTO regexes reject traversal; upload via memory buffers.
- No arbitrary filesystem paths exposed in API responses (SafeHttpFilter redaction).

## Production Rule

Local disk is ephemeral — before horizontal/containerized deployment, bind an
`S3CompatibleFileStorage` implementing the same interface (`STORAGE_*` via secret
manager, private bucket, signed/authorized download path). No fake S3 shipped.

## Preview Storage (§10)

`PreviewStore` + `MemoryPreviewStore` (TTL 30 min, key `fileHash[0:32]`).
Single-instance limitation stands; multi-instance requires shared store or
re-upload flow (supported). No Redis introduced (not approved/needed).
