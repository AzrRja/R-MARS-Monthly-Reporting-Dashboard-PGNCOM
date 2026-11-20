# UAT_SECURITY_R — Live Security Probes (PLAN R §16–§18, J–L, S)

Date: 2026-10-06

- Auth: wrong password → 401; unauthenticated routes → 401 (unit + live guards).
- Actor spoofing: `actorUserId/actorRole` in resolve body → 400; audit actor always
  JWT user (`T-audit-actor-clean`: 0 bad records over 41 audits).
- IDOR: conflict scoped to import (400 on mismatch); file scoped to
  `reportId+fileId` (400 cross-report); viewer can download in-scope file (200).
- RBAC: viewer 403 on preview/import/resolve; PIC 403 on import, allowed resolve
  per policy; ADMIN full. See RBAC_UAT_MATRIX_R.md.
- Download: correct file bytes for authorized scope; no path access (metadata-only
  API, validated objectKeys, traversal rejected at DTO + storage layers).
- No secrets/paths in error payloads (SafeHttpFilter, live error shapes verified).
