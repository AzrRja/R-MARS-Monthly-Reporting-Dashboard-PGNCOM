# EVIDENCE_PHOTO_POLICY_T3 — Per-Evidence Photo Isolation (PLAN T.3)

Date: 2026-10-06

## Identity

Evidence slot = `reportId + reportDeviceId + evidenceType` with
`@@unique(reportId, reportDeviceId, evidenceType)` (migration
`20261006140000_plan_t3_evidence_slot_unique`). One active row per type per
device per report — enforced by the database, not just application logic.

## Behavior

- Upload to a slot REPLACES that slot only (old bytes deleted best-effort,
  audit `REPORT_EVIDENCE_REPLACED`); other types untouched.
- Delete removes one slot only; missing slot = empty DOCX cell, never fallback
  to another type's photo.
- Assembly maps `batteryRef/wlanRef/gsmRef` from exact-type matches only.
- DOCX: media-bytes swap behind existing floating anchors (PNG↔PNG,
  JPEG↔JPEG); ALL same-format anchors in the cell swapped so no stale template
  art shows. Geometry/rels/counts untouched.

## Security (unchanged, verified)

PNG/JPEG + magic bytes, 5MB cap, server-side keys, report+device scope,
ADMIN/PIC writes, viewer blocked, cross-report blocked, wrong type rejected.
