# UAT_CONFLICT_RESOLUTION_R — Live Conflict Flows (PLAN R §11–§16, E–I)

Date: 2026-10-06 | Fixture: controlled 1-row CSV vs live master (`0000163`).

- E (detect): preview reports 3 conflicts, import commits `SUCCESS_WITH_CONFLICTS`,
  `LOCATION_CHANGED` visible via `GET /imports/:id/conflicts`. No auto-overwrite
  (master still `Lampung` before resolution). Audit `CONFLICT_DETECTED` present.
- F (KEEP_EXISTING): 201, master unchanged, conflict RESOLVED, audit present.
- G (MARK_AS_REVIEWED on same conflict): 409 — double resolution blocked.
- H (ACCEPT_SOURCE on fresh conflict): 201, `before:{location:Lampung Utara}` →
  `after:{location:Lampung Utara <runTag>}` — exact single field, before/after
  audited, `ImportLog.updated` incremented, snapshot untouched.
- I (double resolve): 409 `CONFLICT_ALREADY_RESOLVED`, no duplicate mutation/audit.
- J (actor spoofing): body `actorUserId/actorRole` → 400 `ACTOR_SPOOFING_BLOCKED`;
  audit actor always the JWT user.
- K (IDOR): cross-import resolve → 400 `CONFLICT_SCOPE_MISMATCH`; cross-report
  file → 400. No leakage.
