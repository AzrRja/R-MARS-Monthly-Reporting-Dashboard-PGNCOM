# ALIAS_MATCHING_RULES — R-MARS

**READ-ONLY FORENSIC ANALYSIS — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 | Evidence: `FORENSIC_REPORT.md` (T0 76x9, T1 77x4), `CONFLICT_LOG.md` §2, XLSX 75 vs CSV 75 vs DOCX 75/76, PDF pp3-9.

---

## 1. Authority

Aliases are the join key between `devices` (master), `groupings`, and Section 2 tables (T2–T7 all filter to 13 `LAMP_*`). Exact alias must be preserved. Matching rules decide whether two raw strings denote the same device.

---

## 2. Exact Match

**Definition:** `a === b` character-by-character, including every space, underscore, hyphen, and case.

| Example pair | Exact | Result |
|---|---|---|
| `(REG 1) LAMP_OMM` vs `(REG 1) LAMP_OMM` | true | Same device |
| `(REG 1)  MDN_SECURITY_GLUGUR` vs `(REG 1) MDN_SECURITY_GLUGUR` | false | Different raw → conflict |
| `(REG 1) MDN_ KOORD_JARINGAN` vs `(REG 1) MDN_KOORD_JARINGAN` | false | Conflict |

**Use:** Primary key lookup. Only exact hits auto-link without conflict flag. Store raw as-is.

---

## 3. Safe Normalization (matching aid only)

Apply **only for candidate matching**, never overwrite stored raw. Computed view `alias_normalized`.

| Step | Operation | Example |
|---|---|---|
| S1 | Trim leading/trailing whitespace | `␠(REG 1) MDN_OMM␠` → `(REG 1) MDN_OMM` |
| S2 | Collapse consecutive internal whitespace (2+ spaces → 1) | `(REG 1)␠␠MDN_SECURITY_GLUGUR` → `(REG 1) MDN_SECURITY_GLUGUR` |
| S3 | No other changes | — |

**Result interpretation:**
- If safe-normalized values equal → `POSSIBLE_MATCH (SAFE_NORMALIZATION)` → still log CONFLICT UNRESOLVED, suggest canonical but require PIC confirmation.
- If still unequal → no match.

**Examples (safe):**

| RAW A | RAW B | Exact | Safe-normalized equal? | Action |
|---|---|---|---|---|
| `(REG 1)  MDN_SECURITY_GLUGUR` | `(REG 1) MDN_SECURITY_GLUGUR` | false | true | Possible match, flag UNRESOLVED |
| `(REG 1) MDN_ KOORD_JARINGAN` | `(REG 1) MDN_KOORD_JARINGAN` | false | true (S2 collapses `␠` after `_`?) — but `␠` is not consecutive spaces; S1+S2 alone does NOT equate `␠` inside token; so **false** — remains CONFLICT | Keep separate until trimmed |
| `(REG 1) BTM_ OMM` | `(REG 1) BTM_OMM` | false | true (`␠` after `_` removed by S2? no — single space) → actually **false** with S1+S2 only | Flag, need trim-inside-token rule — marked UNSAFE |

Refined: Safe steps above intentionally **do not** strip single interior spaces that change token shape. `(REG 1) MDN_ KOORD_JARINGAN` (underscore-space) vs `(REG 1) MDN_KOORD_JARINGAN` remains **mismatch** under safe rules → correctly blocked.

---

## 4. Unsafe Normalization — FORBIDDEN to apply automatically

Must never be auto-applied; if needed, requires explicit PIC-approved transformation and audit.

| Operation | Example | Why forbidden |
|---|---|---|
| `_` ↔ `-` | `MDN_OP_PAYAPASIR-1` vs `MDN_OP_PAYAPASIR_1` | Changes identifier semantics |
| `SKU` → `SKUD` | `Lokal Offtake SKU` vs `LAMP_OFFTAKE_SKUD-1` | Truncation vs distinct device |
| Strip `(REG 1)` | `MDN_OMM` vs `(REG 1) MDN_OMM` | Prefix is part of alias |
| Remove suffix `-1/-2` | `LAMP_OFFTAKE_SUTAMI-1` → `SUTAMI` | Collapses distinct devices |
| Case folding beyond match | `mdn_omm` → `MDN_OMM` | Case is not defined as insensitive |
| Digit alteration | `0000163` → `163` | Destroys leading zero string type |
| Trim interior single space that changes token | `BTM_ OMM` → `BTM_OMM` | Would hide source typo as non-conflict if auto-applied |

If unsafe step would make two aliases equal → **must remain CONFLICT**, never auto-merged.

---

## 5. Decision Matrix

| Exact | Safe-normalized | Unsafe-normalized | Outcome |
|---|---|---|---|
| true | true | true | **MATCH** — auto-link |
| false | true | true | **POSSIBLE_MATCH (SAFE)** — flag UNRESOLVED, suggest canonical |
| false | false | true | **CONFLICT (UNSAFE)** — remain UNRESOLVED, requires PIC |
| false | false | false | **NO_MATCH** — distinct devices |

---

## 6. Operational Guidance

- Import preview must show both `raw_alias` and `normalized_alias` columns plus match status.
- Apply safe normalization only in preview/matching; persist `raw_alias` as `devices.alias`.
- Future unique constraint on `alias` should be on raw; consider separate `alias_normalized` unique index after all UNRESOLVED conflicts are RESOLVED.
- Snapshot `report_devices` pins raw alias at report time.
