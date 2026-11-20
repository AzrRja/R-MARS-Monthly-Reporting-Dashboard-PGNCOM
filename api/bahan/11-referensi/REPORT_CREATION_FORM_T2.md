# REPORT_CREATION_FORM_T2 — Report Creation Form (PLAN T.2)

Date: 2026-10-06

## Form (`web/src/app/reports/new/page.tsx`)

- **Period**: two `type="date"` pickers (ISO in, `YYYY-MM-DD`). Client blocks
  submit unless both set and `end >= start`; server re-validates (400).
  Verified: `21/08/2026 → 2026-08-21`, `20/09/2026 → 2026-09-20`.
- **Contract**: 4 segmented inputs joined as `seg1.seg2/seg3/seg4` — canonical
  `061200.PK/HK.02/OMM/2024` shown live in mono. Server trims whitespace around
  separators, requires all segments non-empty (400 `INVALID_CONTRACT_NUMBER`).
  No new numbering rule invented.
- **Template**: read-only card (name + version `2026.09` + short hash
  `e3d541a0...9b187b`) loaded from `GET /templates/active`. No editable hash
  input anywhere. Submit disabled until template metadata loads.
- Visual style unchanged (same Card/Button/inputs).
