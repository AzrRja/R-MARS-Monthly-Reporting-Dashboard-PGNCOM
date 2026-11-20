# DATA_CONFLICT_POLICY — R-MARS

**READ-ONLY FORENSIC ANALYSIS — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 | Based on: `FORENSIC_REPORT.md`, `CONFLICT_LOG.md`, `FIELD_MAPPING_2.1-2.4.md`, XLSX/CSV/PDF sources. Governs all future Prisma/domain/DOCX work.

---

## 1. Purpose

Prevent silent data loss when XLSX (75), CSV (75), DOCX T0 (76x9), DOCX T1 (77x4), and PDF (7pp) disagree on alias, identifier, or grouping. Preserve auditability per AGENTS §3.8.

---

## 2. Eight Rules

| # | Rule | Statement | Enforcement |
|---|---|---|---|
| 1 | **Source never overwritten** | No source file is modified. Raw copy retained on import. | Read-only imports; keep `raw_*` column/file hash |
| 2 | **RAW always preserved** | Every conflicting field stores `raw_value` verbatim alongside `canonical_value`. | DB: `*_raw` + `*_canonical` or JSON `raw`; report snapshot stores raw |
| 3 | **Exact match before normalization** | Attempt character-by-character equality first. | `a === b` (including spaces, case, `_`/`-`) |
| 4 | **Normalization only for matching** | If exact fails, normalized comparison is auxiliary, never replaces stored value. | Store `original_alias`; `normalized_alias` computed view |
| 5 | **No silent conflict resolution** | Any divergence creates a `CONFLICT` record flagged `UNRESOLVED` until PIC decision. | Import summary: inserted/updated/skipped/failed + conflict log per AGENTS §17.7 |
| 6 | **Undecided = UNRESOLVED** | If PIC has not ruled, status remains `UNRESOLVED` and blocks promotion to master. | Do not auto-pick variant; block Prisma unique constraint until resolved |
| 7 | **Historical report never auto-wrong** | A deployed report's snapshot is not retroactively "corrected" because master changed. | `report_devices` snapshot is immutable (AGENTS §7); conflicts resolved forward only |
| 8 | **Master not auto-correct** | Master DB is not assumed truth when forensic evidence contradicts it. | Treat XLSX/CSV/DOCX/PDF as peers; require corroboration |

---

## 3. Conflict Lifecycle

```
INGEST → EXACT MATCH → (if miss) SAFE-NORMALIZED MATCH → (if miss or multi-hit) CONFLICT
  → log to CONFLICT_LOG.md + import_log
  → status UNRESOLVED → PIC decision → RESOLVED (canonical chosen, raw retained) → apply forward
```

Historical snapshots: never rewritten.

---

## 4. Storage Pattern (candidate, not Prisma)

- `devices.alias_raw` / `alias_canonical` (or `alias` + `alias_normalized` view)
- `import_logs { file_hash, inserted, updated, skipped, failed, conflicts[] }`
- `conflicts { id, field, value_a, source_a, value_b, source_b, normalized_match, status: UNRESOLVED|RESOLVED, decided_by, decided_at }`

---

## 5. Examples

| RAW A | Source A | RAW B | Source B | Exact | Safe-normalized | Policy outcome |
|---|---|---|---|---|---|---|
| `(REG 1)  MDN_SECURITY_GLUGUR` | DOCX T1 | `(REG 1) MDN_SECURITY_GLUGUR` | CSV | false (double space) | true | CONFLICT UNRESOLVED, keep both raw, canonical TBD |
| `(REG 1) MDN_ KOORD_JARINGAN` | DOCX T0 | `(REG 1) MDN_KOORD_JARINGAN` | CSV | false | true (collapse) | CONFLICT, typo candidate |
| `0000174` vs missing `0000175` | CSV | 13 Lampung aliases | DOCX T4 | — | — | CONFLICT gap, do not auto-fill |
| `SKU` | grouping CSV | `SKUD` | alias | false | false | CONFLICT, unsafe to normalize |

---

## 6. Non-Negotiables

- Identifiers (`subscribe_number`, `gsm_number`, `imei_1/2`, `serial_number`) are STRING; never float-trim leading zeros.
- Leading/trailing whitespace trimmed only in normalized view.
- Snapshot `report_devices` pins `alias_raw`, `serial_number`, `subscribe_number`, `gsm_number`, `imei_1/2`, `location`, `radio_type`, `grouping.channel_raw` at report creation time.
