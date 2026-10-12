# AREA_SOURCE_OF_TRUTH_T2 — Authoritative Area Source (PLAN T.2 Area Requirement)

Date: 2026-10-06

## Finding (pre-implementation audit)

- **AREA_SOURCE**: none existed. No `Area`/`Region`/`Location` master table.
  `Report.area` is a free STRING; `Device.location` holds mixed-case city names
  (`Lampung`, `Medan`) — NOT a master and NOT suitable as one.
- **CURRENT MODEL**: `Report.area TEXT` (+ unique area/period) used as both
  identity and display; schema comment lists the established REGION I values:
  LAMPUNG / MEDAN / BATAM / DUMAI / PALEMBANG.
- **RECOMMENDED SOURCE**: minimal new `Area` registry seeded with exactly those
  5 established values (no invented areas, nothing derived from device rows).

## Implementation

- `Area` model (`code` unique canonical id, `name`, `region`, `isActive`,
  `sortOrder`) + migration `20261006064132_plan_t2_area_master` + seed of the 5.
- `GET /areas` (all authenticated roles) returns active areas ordered.
- `ReportsService.create` requires an active code (`INVALID_AREA` 400 otherwise),
  persists the canonical code — `Report.area` keeps its snapshot strategy
  (historical reports keep stored value even if display names change).
- Frontend `Select Area` dropdown: loading/empty/error states, persists
  selection, submit gated; no free-text path in normal UI.
- LAMPUNG reports fully compatible (same stored code); generation untouched.

## Tests (§2.8)

Backend: registry-active, invalid-rejected, canonical-persist, endpoint-shape,
snapshot-compat. Frontend: dropdown lists DB areas, selection persists and is
submitted, no hardcoded single option. Live: `GET /areas` → 5 codes; MEDAN
create 201; `NOWHERE` → 400 `INVALID_AREA` (test row cleaned up).
