# UI_STATUS_MAPPING_L — R-MARS (PLAN L)

**SOURCE FILES WERE NOT MODIFIED (backend) — FRONTEND STATUS ONLY**

Generated: 2026-10-05 | Phase: PLAN L
Input: `FINAL_DOMAIN_CONTRACT` (2.1–2.7), `REPORT_DATA_CONTRACT` (§5), `AUDIT_H1_REPORT` (H.1 PASS), `DOCX_TEMPLATE_INVENTORY_J` (T5 16 cols), `PRISMA_GO_GATE` (CONDITIONAL GO), `F2.1` 14 detail OK (B01 SPACER, B02 Jawal, B03 Compiring, B07 omitted, B08 O/N, B09 REPRODUCE, B13a REFERENCE)

## 1. Backend Status Values (as stored / returned)

| Source | Values | Origin |
|---|---|---|
| `ReportStatus` (Prisma enum) | `DRAFT`, `REVIEW`, `GENERATED`, `ARCHIVED` | `prisma/schema.prisma` — persisted |
| `ReportStatus` transient (API) | `VALIDATING`, `GENERATING`, `READY`, `VALIDATION_FAILED`, `GENERATION_FAILED` | `REPORT_LIFECYCLE_K` — `overallStatus` in `ValidateReportResponseDto`/`GenerateReportResponseDto` |
| `ReportAssembly` section `status` (Plan I) | `READY`, `READY_WITH_CAVEATS`, `BLOCKED`, `EMPTY`, `REFERENCE`, `BLOCKED_WITH_RAW` | `src/report-assembly/report-assembly.service.ts` — per `FIELD_MAPPING_2.1-2.4` |
| `ImportLog.status` | `PENDING`, `SUCCESS`, `SUCCESS_WITH_CONFLICTS`, `FAILED` | `src/imports/import.engine.ts` |
| `ConflictRecord.resolution` | `UNRESOLVED`, `RESOLVED` | `prisma/schema.prisma` `ImportConflictResolution` |
| `ReportFile.fileType` | `DOCX`, `PDF` (string) | `ReportFile` — `DOCX` in safe subset |

No new backend status invented in Plan L.

## 2. Frontend Mapping (centralized `components/ui/Badge.tsx`)

`Badge({status})` maps **exactly** to backend strings — no aliasing:

| Backend `status` | Frontend `Badge` class | Visual | Semantic |
|---|---|---|---|
| `DRAFT`, `ARCHIVED`, `EMPTY` (neutral) | `bg-zinc-50 text-zinc-600 border-zinc-200` / `bg-slate-100` | gray | neutral / draft |
| `GENERATED`, `READY`, `PASS`, `RESOLVED`, `SUCCESS` | `bg-emerald-50 text-emerald-700 border-emerald-200` | green | success |
| `REVIEW` | `bg-blue-50 text-blue-700 border-blue-200` | blue | info/review |
| `READY_WITH_CAVEATS`, `BLOCKED_WITH_RAW`, `PENDING` | `bg-amber-50 text-amber-700 border-amber-200` | amber | warning/attention |
| `BLOCKED`, `UNRESOLVED`, `FAILED`, `VALIDATION_FAILED`, `GENERATION_FAILED` | `bg-red-50 text-red-700 border-red-200` | red | danger |
| `REFERENCE`, `INFO` | `bg-sky-50 text-sky-700 border-sky-200` | sky | info |

Fallback `map[status] || slate` for unknown values (future `VALIDATING` etc. renders amber/slate without crash).

## 3. Section-Level Mapping (Plan I → UI)

From `ValidateReportResponse.sections[7]` (`ReportValidationService`):

| Section | Backend `status` (from `ReportAssemblyService`) | Badge | UI meaning |
|---|---|---|---|
| `2.1` `preventive_schedules` | `READY_WITH_CAVEATS` (B01 spacer, B02 Jawal) | amber | warning — `blockers: B01, B02` shown expandable |
| `2.2` `call_activities` | `READY_WITH_CAVEATS` (B07 omitted) | amber | warning — `Last Contact` omitted per `Hapus jika tidak ada` |
| `2.3` `device_managements` | `BLOCKED` (B04 `-`, B05 `> <`, B06 `664/741`, B12 P-1, B13b quota) | red | danger **but** `BLOCKED_WITH_RAW` warning: `DOCX generation allowed with caveats (only Alias injected)` — not fatal |
| `2.4` `preventive_inspections` | `READY` (B08 O/N, B09 REPRODUCE) | green | success — `O→OK N→NOK` per P077 |
| `2.5` `corrective_maintenances` | `READY_WITH_CAVEATS` (10 empty placeholder) | amber | warning — `status enum TBD` |
| `2.6` `schedule_realization` | `READY` (B13a REFERENCE) | green | success — hyperlink preserved |
| `2.7` `evidences` | `READY_WITH_CAVEATS` (evidence empty) | amber | warning — `mandatory evidence TBD` |

`validation.passed` is `true` even though `2.3` is `BLOCKED` — because Plan I explicitly permits `BLOCKED_WITH_RAW` (criticalFailed = `BLOCKED && section !== 2.3`). UI shows `overallStatus: READY` (green/amber) vs `VALIDATION_FAILED` (red).

## 4. Rules

- **Not invented:** UI does not create status `NEEDS_FIX`, `DEFER`, `PIC_REQUIRED` — those are `F2_DECISION_GATE_REPORT` blocker states, not section statuses. They appear as `blockers: ["B04 ..."]` inside section cards.
- **Not collapsed:** `BLOCKED_WITH_RAW` is shown as warning/attention (amber), **not** as `PASS` (green) and **not** as `BLOCKED` (red). The spec says *blocked/raw section does not appear as PASS* — `Badge` for `BLOCKED_WITH_RAW` is amber, distinct from `PASS` green.
- **Leading zeros:** `subscribeNumber` `0000163` renders `font-mono` STRING; `0000175` never appears (badge/test).
- **Accessibility:** Status is `Badge` text **plus** color+badge; not color alone (visible text `READY_WITH_CAVEATS` etc. + icon label). All buttons have `aria-label` (`Validate report`, `Generate DOCX`, `Download …`, `Toggle menu`).

## 5. Example

`reports/[id]` Validation card after `POST /reports/:id/validate`:

```
2.1 READY_WITH_CAVEATS  [amber]  blockers: B01 spacer, B02 Jawal
2.2 READY_WITH_CAVEATS  [amber]  B07 omitted
2.3 BLOCKED             [red]    B04 -, B05 >/ , B06 664/741, B12 P-1, B13b quota + warning BLOCKED_WITH_RAW (amber note)
2.4 READY               [green]  O→OK N→NOK
2.5 READY_WITH_CAVEATS  [amber]  empty 10 rows
2.6 READY               [green]  REFERENCE
2.7 READY_WITH_CAVEATS  [amber]  evidence empty
Overall: READY (green/amber) — 20 checks PASS
```

## Traceability

`FINAL_DOMAIN_CONTRACT` (2.1–2.7 READY/BLOCKED), `FINAL_DATA_DICTIONARY`, `REPORT_DATA_CONTRACT` (2.1–2.7), `DOCX_TEMPLATE_INVENTORY_J` (T5 16 cols), `PRISMA_GO_GATE` (CONDITIONAL GO), `F2.1` 14 detail OK, `AUDIT_H1_REPORT` (H.1 PASS), `AGENTS §7` snapshot.
