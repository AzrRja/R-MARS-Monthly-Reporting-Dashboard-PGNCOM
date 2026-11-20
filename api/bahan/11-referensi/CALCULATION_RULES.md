# CALCULATION_RULES — R-MARS

**READ-ONLY FORENSIC ANALYSIS — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 | Sources: `FORENSIC_REPORT.md` §6 (Tables 2–5), `FIELD_MAPPING_2.1-2.4.md`, XLSX/CSV/PDF, AGENTS §5/§12. No Prisma/migration code.

All identifiers remain STRING. Do not coerce `0000163` or durations to float without preserving RAW.

---

## 1. Total Call Duration — `call.total` (Table 3, 15×4)

| Aspect | Detail |
|---|---|
| **INPUT** | `call.raw_duration` per alias (13 rows) as `HH:MM:SS` strings: `00:00:08` … `01:26:00` (T3 R01–R13). Plus optional human note P063 `1 Jam 41 Menit 54 Detik`. |
| **FORMULA (candidate)** | `total_seconds = Σ parseHHMMSS(raw_duration)` where `parse = HH*3600+MM*60+SS`. `total_hhmmss = floor(total_seconds/3600):pad2(floor((total_seconds%3600)/60)):pad2(total_seconds%60)`. Human variant: `Jam/Menit/Detik` formatting `id-ID`. |
| **OUTPUT** | `HH:MM:SS` string (e.g. `01:41:54`) and/or human `1 Jam 41 Menit 54 Detik`. |
| **UNIT** | seconds (internal), `HH:MM:SS` (stored/display) |
| **ROUNDING** | integer seconds, no fractional; `HH` unbounded (>24 allowed) |
| **EDGE CASES** | blank/missing duration → `0` or exclude? — **TBD**. Gap `0000175` missing alias → exclude. Invalid `HH:MM:SS` → fail row, include in import_log failed. Null Total row (T3 R14 `Total` blank) → must compute. |
| **STATUS** | **TBD** — AGENTS §12 says CALCULATED but template alone cannot prove Total is sum vs manual entry. Keep both `raw_total` and `calculated_total_seconds`; verify by summing 13 durations vs note `01:41:54`. |

---

## 2. WiFi Comparison — `dm.wifi_comparison` (`Compiring Usage Wifi`, Table 4)

| Aspect | Detail |
|---|---|
| **INPUT** | `dm.wifi_current` (Wifi Usage MB, MANUAL/IMPORTED) and `dm.wifi_prev` (Wifi P-1, history) as numeric strings (nullable, unit MB). Evidence: R02 `664` / `741`. |
| **FORMULA (candidate)** | `if current is null or prev is null → null/blank/"-" (TBD)` else if `current > prev → ">"` else if `current < prev → "<"` else `"=" or blank (TBD)`. Header `P-1` implies comparison vs previous period. |
| **OUTPUT** | enum `">"` / `"<"` / `"="` / `"-"` / blank — preserve RAW symbol |
| **UNIT** | none |
| **ROUNDING** | compare as numeric MB (parse as decimal string, not float-trim); no rounding |
| **EDGE CASES** | Either input `"-"` (UNRESOLVED semantics) → do not coerce to 0; blank → undecided; non-numeric `">"` contaminating numeric column (R01) indicates example data misalignment — must not parse `"> 664"` as `664`. |
| **STATUS** | **TBD** — `SOURCE_TEXT="Compiring"` preserved; business rule (strict >/< vs threshold) needs PIC. |

---

## 3. GSM Comparison — `dm.gsm_comparison` (`Compiring Usage GSM`, Table 4)

Same as WiFi, GSM domain.

| Aspect | Detail |
|---|---|
| **INPUT** | `dm.gsm_current` and `dm.gsm_prev` (MB, nullable) |
| **FORMULA (candidate)** | identical to WiFi: `current vs prev → ">" / "<" / "="` |
| **OUTPUT** | enum `">"` / `"<"` / `"-"` / blank |
| **UNIT** | none |
| **ROUNDING** | N/A |
| **EDGE CASES** | same as WiFi; template shows mostly blank numerics with only symbols `>`/`<` → cannot infer threshold |
| **STATUS** | **TBD** — typo `Compiring` preserved; awaiting rule. |

---

## 4. GSM 80% dari Maximum Quota — `dm.gsm_80pct` (Table 4, last column)

| Aspect | Detail |
|---|---|
| **INPUT** | `dm.gsm_current` (MB) and `gsm_max_quota_GB` — **quota value not present in template** (header truncated `GSM 80% dari  GB`). Expected unit GB. |
| **FORMULA (candidate)** | `quota_mb = quota_gb * 1024` (or 1000 — TBD) ; `threshold = quota_mb * 0.8` ; `if current >= threshold → ">" or flag true else "<"/false`. Alternatively display `current/quota` ratio. |
| **OUTPUT** | enum `">"` / `"<"` / boolean `exceeds_80` / numeric percent — **TBD** which rendering template expects |
| **UNIT** | MB vs GB — conversion factor TBD |
| **ROUNDING** | if percent, TBD (e.g. 1 decimal) |
| **EDGE CASES** | Missing quota → cannot compute; current `"-"` → null; header missing GB value → blocker. Template shows `-` / `>` / `<` in this column (same symbols as comparison) → ambiguous whether this is also a comparison or a flag. |
| **STATUS** | **TBD** — formula not evidenced; requires quota source (contract? device plan?) — AGENTS §24 open. |

---

## 5. Period Label — `reports.period_label`

| Aspect | Detail |
|---|---|
| **INPUT** | `period_start` date, `period_end` date |
| **FORMULA** | `formatDate(start, "d MMMM yyyy", "id-ID") + " s.d. " + formatDate(end, ...)` e.g. `21 Agustus s.d. 20 September 2026` |
| **OUTPUT** | human string for Cover P025 |
| **UNIT** | — |
| **ROUNDING** | — |
| **EDGE CASES** | Custom period not calendar month — always use actual dates |
| **STATUS** | **CONFIRMED** derived — not a source field. |

---

## 6. Other Candidates (no formula yet)

| Candidate | INPUT | STATUS |
|---|---|---|
| `wifi_prev` / `gsm_prev` retrieval | Previous `reports` → `report_devices` snapshot history for same alias | **CALCULATED/AUTO** via history lookup — formula is fetch, not arithmetic; P-1 source empty in `05-device-management/` — **TBD** source |
| Evidence image placement | `evidence.*_ref` object keys | Not calculated — UPLOAD |
| Inspection `OK/NOK` rendering | `OK`/`NOK`/`TBD` store → `O`/`N` letter | Mapping `OK→O, NOK→N` confirmed by Note P077, but graphical ☐/☑ alternative **TBD** (see CHECKBOX_SPEC) |

---

## 7. Summary

| Rule | Inputs proven? | Formula proven? | Output proven? | Status |
|---|---|---|---|---|
| Total call duration | RAW durations proven (13 rows) | Sum candidate inferred | `HH:MM:SS` + human | **TBD** |
| WiFi comparison | current/prev partially (664/741) | `current vs prev` inferred | `>`/`<` symbols proven | **TBD** |
| GSM comparison | same | same | same | **TBD** |
| GSM 80% quota | current partially, quota **missing** | Not evidenced | `>`/`<`/`-` ambiguous | **TBD** |
| Period label | dates INPUT | Formatting inferred | string | CONFIRMED derived |

**None of the TBD rules are safe to hard-code in Prisma/generator until PIC confirms formula, unit (1024 vs 1000), null handling for `"-"`, and whether Total is mandatory calculated.**

